/** Public data types of the Service Bus SDK. */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/**
 * OAuth access-token source. `token` is consulted first; `getToken` may be
 * async and is invoked single-flight (one refresh shared by every concurrent
 * request) when `token` is empty.
 */
export interface AccessTokenProvider {
  readonly token?: string;
  readonly getToken?: () => string | Promise<string>;
}

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Single-flight OAuth token source (takes precedence over `accessToken`). */
  tokenProvider?: AccessTokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable sleep implementation (default `setTimeout`). */
  sleep?: (ms: number) => Promise<void>;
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
