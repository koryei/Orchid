/**
 * Domain vocabulary of the Azure Event Grid management plane: the shapes the
 * OpenAPI document describes, plus the parameter interfaces accepted by the
 * generated SDK methods.
 */
import type { TokenSource } from "./auth";

/** Web-Standard fetch subset the SDK depends on. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state shared by Event Grid resources. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Canceled" | "Failed";

/** Base Azure resource shape. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Azure tracked resource: a resource with a location and tags. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Input schema accepted when publishing events. */
export type InputSchema = "EventGridSchema" | "CustomEventSchema" | "CloudEventV01Schema";

/** Event delivery schema of an event subscription. */
export type EventDeliverySchema = "EventGridSchema" | "CloudEventV01Schema" | "CustomInputSchema";

/** Discriminator values for event subscription destinations. */
export type EndpointType = "WebHook" | "EventHub" | "StorageQueue" | "HybridConnection" | "ServiceBusQueue";

/** Discriminator values for advanced filters. */
export type AdvancedFilterOperatorType =
  | "NumberIn"
  | "NumberNotIn"
  | "NumberLessThan"
  | "NumberGreaterThan"
  | "NumberLessThanOrEquals"
  | "NumberGreaterThanOrEquals"
  | "BoolEquals"
  | "StringIn"
  | "StringNotIn"
  | "StringBeginsWith"
  | "StringEndsWith"
  | "StringContains";

/** Field mapping for a single target field. */
export interface JsonField {
  readonly sourceField?: string;
}

/** Field mapping with a fallback default value. */
export interface JsonFieldWithDefault extends JsonField {
  readonly defaultValue?: string;
}

/** Properties of a JSON input schema mapping. */
export interface JsonInputSchemaMappingProperties {
  readonly dataVersion?: JsonFieldWithDefault;
  readonly eventTime?: JsonField;
  readonly eventType?: JsonFieldWithDefault;
  readonly id?: JsonField;
  readonly subject?: JsonFieldWithDefault;
  readonly topic?: JsonField;
}

/** Base type for input schema mappings. */
export interface InputSchemaMapping {
  readonly inputSchemaMappingType?: "Json";
}

/** Maps a custom input schema onto the Event Grid event schema. */
export interface JsonInputSchemaMapping extends InputSchemaMapping {
  readonly properties?: JsonInputSchemaMappingProperties;
}

/** Properties of a topic. */
export interface TopicProperties {
  readonly endpoint?: string;
  readonly inputSchema?: InputSchema;
  readonly inputSchemaMapping?: InputSchemaMapping;
  readonly provisioningState?: ProvisioningState;
}

/** An Event Grid topic. */
export interface Topic extends TrackedResource {
  readonly properties?: TopicProperties;
}

/** Properties accepted when updating a topic. */
export interface TopicUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** The two shared access keys of a topic. */
export interface TopicSharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** Request body used to regenerate a topic key. */
export interface TopicRegenerateKeyRequest {
  readonly keyName: string;
}

/** Result of listing topics. */
export interface TopicsListResult {
  readonly nextLink?: string;
  readonly value?: readonly Topic[];
}

/** Properties of a domain. */
export interface DomainProperties {
  readonly endpoint?: string;
  readonly inputSchema?: InputSchema;
  readonly inputSchemaMapping?: InputSchemaMapping;
  readonly provisioningState?: ProvisioningState;
}

/** An Event Grid domain. */
export interface Domain extends TrackedResource {
  readonly properties?: DomainProperties;
}

/** Properties accepted when updating a domain. */
export interface DomainUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** The two shared access keys of a domain. */
export interface DomainSharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** Request body used to regenerate a domain key. */
export interface DomainRegenerateKeyRequest {
  readonly keyName: string;
}

/** Result of listing domains. */
export interface DomainsListResult {
  readonly nextLink?: string;
  readonly value?: readonly Domain[];
}

/** Properties of a domain topic. */
export interface DomainTopicProperties {
  readonly provisioningState?: ProvisioningState;
}

/** A topic inside a domain. */
export interface DomainTopic extends Resource {
  readonly properties?: DomainTopicProperties;
}

/** Result of listing domain topics. */
export interface DomainTopicsListResult {
  readonly nextLink?: string;
  readonly value?: readonly DomainTopic[];
}

/** Properties of a topic type. */
export interface TopicTypeProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly provider?: string;
  readonly provisioningState?: ProvisioningState;
  readonly resourceRegionType?: "RegionalResource" | "GlobalResource";
  readonly supportedLocations?: readonly string[];
}

/** Metadata describing a topic type. */
export interface TopicTypeInfo extends Resource {
  readonly properties?: TopicTypeProperties;
}

/** Result of listing topic types. */
export interface TopicTypesListResult {
  readonly value?: readonly TopicTypeInfo[];
}

/** Properties of an event type. */
export interface EventTypeProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly isInDefaultSet?: boolean;
  readonly schemaUrl?: string;
}

/** An event type published by a topic type. */
export interface EventType extends Resource {
  readonly properties?: EventTypeProperties;
}

/** Result of listing event types. */
export interface EventTypesListResult {
  readonly value?: readonly EventType[];
}

/** Display information for an operation. */
export interface OperationInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One Event Grid resource-provider operation. */
export interface Operation {
  readonly display?: OperationInfo;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Result of listing operations. */
export interface OperationsListResult {
  readonly value?: readonly Operation[];
}

/** Advanced filter base shape. */
export interface AdvancedFilter {
  readonly key?: string;
  readonly operatorType: AdvancedFilterOperatorType;
}

/** Numeric advanced filter carrying a single value. */
export interface NumberValueAdvancedFilter extends AdvancedFilter {
  readonly value?: number;
}

/** Numeric advanced filter carrying a set of values. */
export interface NumberSetAdvancedFilter extends AdvancedFilter {
  readonly values?: readonly number[];
}

/** Boolean advanced filter. */
export interface BoolEqualsAdvancedFilter extends AdvancedFilter {
  readonly value?: boolean;
}

/** String advanced filter carrying a set of values. */
export interface StringSetAdvancedFilter extends AdvancedFilter {
  readonly values?: readonly string[];
}

/** Filter applied to an event subscription. */
export interface EventSubscriptionFilter {
  readonly advancedFilters?: readonly AdvancedFilter[];
  readonly includedEventTypes?: readonly string[];
  readonly isSubjectCaseSensitive?: boolean;
  readonly subjectBeginsWith?: string;
  readonly subjectEndsWith?: string;
}

/** Retry policy of an event subscription. */
export interface RetryPolicy {
  readonly eventTimeToLiveInMinutes?: number;
  readonly maxDeliveryAttempts?: number;
}

/** Base type for event subscription destinations. */
export interface EventSubscriptionDestination {
  readonly endpointType?: EndpointType;
}

/** Webhook destination. */
export interface WebHookEventSubscriptionDestination extends EventSubscriptionDestination {
  readonly properties?: {
    readonly endpointBaseUrl?: string;
    readonly endpointUrl?: string;
  };
}

/** Event hub destination. */
export interface EventHubEventSubscriptionDestination extends EventSubscriptionDestination {
  readonly properties?: { readonly resourceId?: string };
}

/** Storage queue destination. */
export interface StorageQueueEventSubscriptionDestination extends EventSubscriptionDestination {
  readonly properties?: { readonly queueName?: string; readonly resourceId?: string };
}

/** Hybrid connection destination. */
export interface HybridConnectionEventSubscriptionDestination extends EventSubscriptionDestination {
  readonly properties?: { readonly resourceId?: string };
}

/** Service bus queue destination. */
export interface ServiceBusQueueEventSubscriptionDestination extends EventSubscriptionDestination {
  readonly properties?: { readonly resourceId?: string };
}

/** Base type for dead letter destinations. */
export interface DeadLetterDestination {
  readonly endpointType?: "StorageBlob";
}

/** Storage blob dead letter destination. */
export interface StorageBlobDeadLetterDestination extends DeadLetterDestination {
  readonly properties?: { readonly blobContainerName?: string; readonly resourceId?: string };
}

/** Properties of an event subscription. */
export interface EventSubscriptionProperties {
  readonly deadLetterDestination?: DeadLetterDestination;
  readonly destination?: EventSubscriptionDestination;
  readonly eventDeliverySchema?: EventDeliverySchema;
  readonly expirationTimeUtc?: string;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly provisioningState?: ProvisioningState | "AwaitingManualAction";
  readonly retryPolicy?: RetryPolicy;
  readonly topic?: string;
}

/** An event subscription. */
export interface EventSubscription extends Resource {
  readonly properties?: EventSubscriptionProperties;
}

/** Properties accepted when updating an event subscription. */
export interface EventSubscriptionUpdateParameters {
  readonly deadLetterDestination?: DeadLetterDestination;
  readonly destination?: EventSubscriptionDestination;
  readonly eventDeliverySchema?: EventDeliverySchema;
  readonly expirationTimeUtc?: string;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly retryPolicy?: RetryPolicy;
}

/** Result of listing event subscriptions. */
export interface EventSubscriptionsListResult {
  readonly nextLink?: string;
  readonly value?: readonly EventSubscription[];
}

/** Full endpoint URL of an event subscription. */
export interface EventSubscriptionFullUrl {
  readonly endpointUrl?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server. */
  baseUrl?: string;
  /** Default `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Single-flight token source used when `accessToken` is absent. */
  tokenSource?: TokenSource;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options shared by every operation. */
export interface CommonParams {
  readonly apiVersion?: string;
}

/** Paging and OData filter query parameters. */
export interface ListQueryParams {
  /** OData filter expression (`$filter`). */
  readonly filter?: string;
  /** Maximum number of results to return (`$top`). */
  readonly top?: number;
}

/** Label filter used by event subscription listings. */
export interface EventSubscriptionListQueryParams extends ListQueryParams {
  readonly label?: string;
}

/** Options for subscription-scoped operations. */
export interface SubscriptionParams extends CommonParams {
  readonly subscriptionId: string;
}

/** Options for resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Options for `TopicTypes_Get` and `TopicTypes_ListEventTypes`. */
export interface TopicTypeParams extends CommonParams {
  readonly topicTypeName: string;
}

/** Options for subscription-scoped listings. */
export interface SubscriptionListParams extends SubscriptionParams, ListQueryParams {}

/** Options for resource-group-scoped listings. */
export interface ResourceGroupListParams extends ResourceGroupParams, ListQueryParams {}

/** Options for global event subscription listings. */
export interface EventSubscriptionsListParams extends SubscriptionParams, EventSubscriptionListQueryParams {}

/** Options for resource-group event subscription listings. */
export interface EventSubscriptionsByResourceGroupListParams extends ResourceGroupParams, EventSubscriptionListQueryParams {}

/** Options for regional event subscription listings. */
export interface EventSubscriptionsRegionalListParams extends EventSubscriptionsListParams {
  readonly location: string;
}

/** Options for regional resource-group event subscription listings. */
export interface EventSubscriptionsRegionalByResourceGroupListParams extends EventSubscriptionsByResourceGroupListParams {
  readonly location: string;
}

/** Options for topic-type event subscription listings. */
export interface EventSubscriptionsByTopicTypeListParams extends EventSubscriptionsListParams {
  readonly topicTypeName: string;
}

/** Options for regional topic-type event subscription listings. */
export interface EventSubscriptionsRegionalByTopicTypeListParams extends EventSubscriptionsRegionalListParams {
  readonly topicTypeName: string;
}

/** Options for resource-group topic-type event subscription listings. */
export interface EventSubscriptionsByResourceGroupTopicTypeListParams extends EventSubscriptionsByResourceGroupListParams {
  readonly topicTypeName: string;
}

/** Options for regional resource-group topic-type event subscription listings. */
export interface EventSubscriptionsRegionalByResourceGroupTopicTypeListParams extends EventSubscriptionsRegionalByResourceGroupListParams {
  readonly topicTypeName: string;
}

/** Options addressing one domain. */
export interface DomainParams extends ResourceGroupParams {
  readonly domainName: string;
}

/** Options for `Domains_CreateOrUpdate`. */
export interface DomainCreateParams extends DomainParams {
  readonly body: Domain;
}

/** Options for `Domains_Update`. */
export interface DomainUpdateParams extends DomainParams {
  readonly body: DomainUpdateParameters;
}

/** Options for `Domains_RegenerateKey`. */
export interface DomainRegenerateKeyParams extends DomainParams {
  readonly body: DomainRegenerateKeyRequest;
}

/** Options addressing one domain topic. */
export interface DomainTopicParams extends DomainParams {
  readonly domainTopicName: string;
}

/** Options for `EventSubscriptions_ListByDomainTopic`. */
export interface EventSubscriptionsByDomainTopicListParams extends ResourceGroupParams, EventSubscriptionListQueryParams {
  readonly domainName: string;
  readonly topicName: string;
}

/** Options addressing one topic. */
export interface TopicParams extends ResourceGroupParams {
  readonly topicName: string;
}

/** Options for `Topics_CreateOrUpdate`. */
export interface TopicCreateParams extends TopicParams {
  readonly body: Topic;
}

/** Options for `Topics_Update`. */
export interface TopicUpdateParams extends TopicParams {
  readonly body: TopicUpdateParameters;
}

/** Options for `Topics_RegenerateKey`. */
export interface TopicRegenerateKeyParams extends TopicParams {
  readonly body: TopicRegenerateKeyRequest;
}

/** Options addressing a resource of an arbitrary provider. */
export interface ProviderResourceParams extends ResourceGroupParams {
  readonly providerNamespace: string;
  readonly resourceTypeName: string;
  readonly resourceName: string;
}

/** Options for `EventSubscriptions_ListByResource`. */
export interface EventSubscriptionsByResourceListParams extends ProviderResourceParams, EventSubscriptionListQueryParams {}

/** Options addressing one scoped event subscription. */
export interface ScopedEventSubscriptionParams extends CommonParams {
  readonly scope: string;
  readonly eventSubscriptionName: string;
}

/** Options for `EventSubscriptions_CreateOrUpdate`. */
export interface ScopedEventSubscriptionCreateParams extends ScopedEventSubscriptionParams {
  readonly body: EventSubscription;
}

/** Options for `EventSubscriptions_Update`. */
export interface ScopedEventSubscriptionUpdateParams extends ScopedEventSubscriptionParams {
  readonly body: EventSubscriptionUpdateParameters;
}
