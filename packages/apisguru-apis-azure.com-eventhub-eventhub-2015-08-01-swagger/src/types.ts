/**
 * Public type surface of the Azure Event Hubs management-plane SDK.
 *
 * Everything in this module is a type: it is erased at build time, so the
 * runtime bundle only carries the table-driven client.
 */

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

/** Access right carried by a shared access authorization rule. */
export type AccessRight = "Manage" | "Send" | "Listen";

/** Key that can be regenerated for an authorization rule. */
export type PolicyKey = "PrimaryKey" | "SecondaryKey";

/** State of a Namespace as reported by the resource provider. */
export type NamespaceState =
  | "Unknown"
  | "Creating"
  | "Created"
  | "Activating"
  | "Enabling"
  | "Active"
  | "Disabling"
  | "Disabled"
  | "SoftDeleting"
  | "SoftDeleted"
  | "Removing"
  | "Removed"
  | "Failed";

/** Status of an Event Hub entity. */
export type EntityStatus =
  | "Active"
  | "Disabled"
  | "Restoring"
  | "SendDisabled"
  | "ReceiveDisabled"
  | "Creating"
  | "Deleting"
  | "Renaming"
  | "Unknown";

/** Billing tier of a Namespace SKU. */
export type SkuTier = "Basic" | "Standard" | "Premium";

/** Base resource shape shared by every ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource with a location and tags. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** SKU parameters supplied to the create Namespace operation. */
export interface Sku {
  readonly capacity?: number;
  readonly name?: "Basic" | "Standard";
  readonly tier: SkuTier;
}

/** Properties of a Namespace. */
export interface NamespaceProperties {
  readonly createdAt?: string;
  readonly enabled?: boolean;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
  readonly status?: NamespaceState;
  readonly updatedAt?: string;
}

/** Single Namespace item returned by list or get operations. */
export interface NamespaceResource extends TrackedResource {
  readonly properties?: NamespaceProperties;
  readonly sku?: Sku;
}

/** Result of a Namespace list operation. */
export interface NamespaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NamespaceResource[];
}

/** Parameters supplied to the Create Or Update Namespace operation. */
export interface NamespaceCreateOrUpdateParameters {
  readonly location: string;
  readonly properties?: NamespaceProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** Parameters supplied to the Patch/update Namespace operation. */
export interface NamespaceUpdateParameter {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** Parameter supplied to the check Namespace name availability operation. */
export interface CheckNameAvailabilityParameter {
  readonly name: string;
}

/** Why a Namespace name is unavailable. */
export type UnavailableReason =
  | "None"
  | "InvalidName"
  | "SubscriptionIsDisabled"
  | "NameInUse"
  | "NameInLockdown"
  | "TooManyNamespaceInCurrentSubscription";

/** Result of the check Namespace name availability operation. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: UnavailableReason;
}

/** Properties supplied to create or update a shared access authorization rule. */
export interface SharedAccessAuthorizationRuleProperties {
  readonly rights: readonly AccessRight[];
}

/** Single item in a list or get AuthorizationRule operation. */
export interface SharedAccessAuthorizationRuleResource extends Resource {
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** Result of the list Authorization Rules operation. */
export interface SharedAccessAuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SharedAccessAuthorizationRuleResource[];
}

/** Parameters supplied to the Create Or Update Authorization Rules operation. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** Parameters supplied to the regenerate Authorization Rule keys operation. */
export interface RegenerateKeysParameters {
  readonly policykey?: PolicyKey;
}

/** Namespace or Event Hub connection string bundle. */
export interface ResourceListKeys {
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Properties of an Event Hub. */
export interface EventHubProperties {
  readonly createdAt?: string;
  readonly messageRetentionInDays?: number;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly status?: EntityStatus;
  readonly updatedAt?: string;
}

/** Single Event Hub item returned by list or get operations. */
export interface EventHubResource extends Resource {
  readonly properties?: EventHubProperties;
}

/** Result of the list Event Hubs operation. */
export interface EventHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly EventHubResource[];
}

/** Parameters supplied to the Create Or Update Event Hub operation. */
export interface EventHubCreateOrUpdateParameters {
  readonly location: string;
  readonly name?: string;
  readonly properties?: EventHubProperties;
  readonly type?: string;
}

/** Properties supplied to create or update a consumer group. */
export interface ConsumerGroupProperties {
  readonly createdAt?: string;
  readonly eventHubPath?: string;
  readonly updatedAt?: string;
  readonly userMetadata?: string;
}

/** Single item in a list or get consumer group operation. */
export interface ConsumerGroupResource extends Resource {
  readonly properties?: ConsumerGroupProperties;
}

/** Result of the list consumer groups operation. */
export interface ConsumerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConsumerGroupResource[];
}

/** Parameters supplied to the Create Or Update Consumer Group operation. */
export interface ConsumerGroupCreateOrUpdateParameters {
  readonly location: string;
  readonly name?: string;
  readonly properties?: ConsumerGroupProperties;
  readonly type?: string;
}

/** Display metadata of one Event Hub REST API operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One Event Hub REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Event Hub operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async bearer-token source shared by concurrent requests. */
  tokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 4194304). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `operationsList`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options identifying a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options identifying a Namespace. */
export interface NamespaceParams extends ResourceGroupParams {
  namespaceName: string;
}

/** Options identifying an authorization rule of a Namespace or Event Hub. */
export interface AuthorizationRuleParams extends NamespaceParams {
  authorizationRuleName: string;
}

/** Options identifying an Event Hub. */
export interface EventHubParams extends NamespaceParams {
  eventHubName: string;
}

/** Options identifying an authorization rule of an Event Hub. */
export interface EventHubRuleParams extends EventHubParams {
  authorizationRuleName: string;
}

/** Options identifying a consumer group of an Event Hub. */
export interface ConsumerGroupParams extends EventHubParams {
  consumerGroupName: string;
}

/** Response entity of every operation, keyed by OpenAPI operation id. */
export interface OperationReturns {
  Operations_List: OperationListResult;
  Namespaces_CheckNameAvailability: CheckNameAvailabilityResult;
  Namespaces_ListBySubscription: NamespaceListResult;
  Namespaces_ListByResourceGroup: NamespaceListResult;
  Namespaces_Delete: void;
  Namespaces_Get: NamespaceResource;
  Namespaces_Update: NamespaceResource;
  Namespaces_CreateOrUpdate: NamespaceResource;
  Namespaces_ListAuthorizationRules: SharedAccessAuthorizationRuleListResult;
  Namespaces_DeleteAuthorizationRule: void;
  Namespaces_GetAuthorizationRule: SharedAccessAuthorizationRuleResource;
  Namespaces_CreateOrUpdateAuthorizationRule: SharedAccessAuthorizationRuleResource;
  Namespaces_ListKeys: ResourceListKeys;
  Namespaces_RegenerateKeys: ResourceListKeys;
  EventHubs_ListAll: EventHubListResult;
  EventHubs_Delete: void;
  EventHubs_Get: EventHubResource;
  EventHubs_CreateOrUpdate: EventHubResource;
  EventHubs_ListAuthorizationRules: SharedAccessAuthorizationRuleListResult;
  EventHubs_DeleteAuthorizationRule: void;
  EventHubs_GetAuthorizationRule: SharedAccessAuthorizationRuleResource;
  EventHubs_PostAuthorizationRule: SharedAccessAuthorizationRuleResource;
  EventHubs_CreateOrUpdateAuthorizationRule: SharedAccessAuthorizationRuleResource;
  EventHubs_ListKeys: ResourceListKeys;
  EventHubs_RegenerateKeys: ResourceListKeys;
  ConsumerGroups_ListAll: ConsumerGroupListResult;
  ConsumerGroups_Delete: void;
  ConsumerGroups_Get: ConsumerGroupResource;
  ConsumerGroups_CreateOrUpdate: ConsumerGroupResource;
}

type CamelCase<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<CamelCase<Tail>>}`
  : S;

/** One method per operation, named after the camel-cased operation id. */
export type OperationMethods = {
  [K in keyof OperationReturns as Uncapitalize<CamelCase<K & string>>]: (
    input?: Record<string, unknown>,
    options?: RequestOptions
  ) => Promise<OperationReturns[K]>;
};
