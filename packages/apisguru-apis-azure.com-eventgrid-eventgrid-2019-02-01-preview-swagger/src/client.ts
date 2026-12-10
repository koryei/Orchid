/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management plane
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDER = "/providers/Microsoft.EventGrid";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const GROUP = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const GROUP_PROVIDER = `${GROUP}${PROVIDER}`;
const TOPIC_ROOT = `${GROUP_PROVIDER}/topics/{topicName}`;
const DOMAIN_ROOT = `${GROUP_PROVIDER}/domains/{domainName}`;
const DOMAIN_TOPIC_ROOT = `${DOMAIN_ROOT}/topics/{domainTopicName}`;
const EVENT_SUBSCRIPTION_ROOT = `${GROUP_PROVIDER}/eventSubscriptions`;
const SCOPED_SUBSCRIPTION = "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";
const RESOURCE_ROOT = `${GROUP}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${PROVIDER}/operations`, operationId: "Operations_List" },
  { method: "GET", path: `${PROVIDER}/topicTypes`, operationId: "TopicTypes_List" },
  { method: "GET", path: `${PROVIDER}/topicTypes/{topicTypeName}`, operationId: "TopicTypes_Get" },
  { method: "GET", path: `${PROVIDER}/topicTypes/{topicTypeName}/eventTypes`, operationId: "TopicTypes_ListEventTypes" },
  { method: "GET", path: `${SUBSCRIPTION}${PROVIDER}/domains`, operationId: "Domains_ListBySubscription" },
  { method: "GET", path: `${SUBSCRIPTION}${PROVIDER}/eventSubscriptions`, operationId: "EventSubscriptions_ListGlobalBySubscription" },
  { method: "GET", path: `${SUBSCRIPTION}${PROVIDER}/locations/{location}/eventSubscriptions`, operationId: "EventSubscriptions_ListRegionalBySubscription" },
  { method: "GET", path: `${SUBSCRIPTION}${PROVIDER}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType" },
  { method: "GET", path: `${SUBSCRIPTION}${PROVIDER}/topicTypes/{topicTypeName}/eventSubscriptions`, operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType" },
  { method: "GET", path: `${SUBSCRIPTION}${PROVIDER}/topics`, operationId: "Topics_ListBySubscription" },
  { method: "GET", path: `${GROUP_PROVIDER}/domains`, operationId: "Domains_ListByResourceGroup" },
  { method: "DELETE", path: DOMAIN_ROOT, operationId: "Domains_Delete" },
  { method: "GET", path: DOMAIN_ROOT, operationId: "Domains_Get" },
  { method: "PATCH", path: DOMAIN_ROOT, operationId: "Domains_Update" },
  { method: "PUT", path: DOMAIN_ROOT, operationId: "Domains_CreateOrUpdate" },
  { method: "POST", path: `${DOMAIN_ROOT}/listKeys`, operationId: "Domains_ListSharedAccessKeys" },
  { method: "POST", path: `${DOMAIN_ROOT}/regenerateKey`, operationId: "Domains_RegenerateKey" },
  { method: "GET", path: `${DOMAIN_ROOT}/topics`, operationId: "DomainTopics_ListByDomain" },
  { method: "DELETE", path: DOMAIN_TOPIC_ROOT, operationId: "DomainTopics_Delete" },
  { method: "GET", path: DOMAIN_TOPIC_ROOT, operationId: "DomainTopics_Get" },
  { method: "PUT", path: DOMAIN_TOPIC_ROOT, operationId: "DomainTopics_CreateOrUpdate" },
  { method: "GET", path: `${DOMAIN_ROOT}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions`, operationId: "EventSubscriptions_ListByDomainTopic" },
  { method: "GET", path: EVENT_SUBSCRIPTION_ROOT, operationId: "EventSubscriptions_ListGlobalByResourceGroup" },
  { method: "GET", path: `${GROUP_PROVIDER}/locations/{location}/eventSubscriptions`, operationId: "EventSubscriptions_ListRegionalByResourceGroup" },
  { method: "GET", path: `${GROUP_PROVIDER}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType" },
  { method: "GET", path: `${GROUP_PROVIDER}/topicTypes/{topicTypeName}/eventSubscriptions`, operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType" },
  { method: "GET", path: `${GROUP_PROVIDER}/topics`, operationId: "Topics_ListByResourceGroup" },
  { method: "DELETE", path: TOPIC_ROOT, operationId: "Topics_Delete" },
  { method: "GET", path: TOPIC_ROOT, operationId: "Topics_Get" },
  { method: "PATCH", path: TOPIC_ROOT, operationId: "Topics_Update" },
  { method: "PUT", path: TOPIC_ROOT, operationId: "Topics_CreateOrUpdate" },
  { method: "POST", path: `${TOPIC_ROOT}/listKeys`, operationId: "Topics_ListSharedAccessKeys" },
  { method: "POST", path: `${TOPIC_ROOT}/regenerateKey`, operationId: "Topics_RegenerateKey" },
  { method: "GET", path: `${RESOURCE_ROOT}/eventSubscriptions`, operationId: "EventSubscriptions_ListByResource" },
  { method: "GET", path: `${RESOURCE_ROOT}/eventTypes`, operationId: "Topics_ListEventTypes" },
  { method: "DELETE", path: SCOPED_SUBSCRIPTION, operationId: "EventSubscriptions_Delete" },
  { method: "GET", path: SCOPED_SUBSCRIPTION, operationId: "EventSubscriptions_Get" },
  { method: "PATCH", path: SCOPED_SUBSCRIPTION, operationId: "EventSubscriptions_Update" },
  { method: "PUT", path: SCOPED_SUBSCRIPTION, operationId: "EventSubscriptions_CreateOrUpdate" },
  { method: "POST", path: `${SCOPED_SUBSCRIPTION}/getFullUrl`, operationId: "EventSubscriptions_GetFullUrl" },
];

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
const DEFAULT_API_VERSION = "2019-02-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface QueryParams extends CommonParams, EventSubscriptionListQueryParams {}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | undefined, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function encodeScope(value: string | undefined): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0 || trimmed.includes("..") || trimmed.includes("\\") || /[\u0000-\u001f]/.test(trimmed)) {
    throw new Error("Unsafe path parameter: scope");
  }
  return trimmed
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function buildPath(template: string, params: object): string {
  const values = params as Record<string, string | undefined>;
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) =>
    name === "scope" ? encodeScope(values[name]) : encodeSegment(values[name], name)
  );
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
 * Typed client for the Azure Event Grid management plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const topics = await client.topicsListByResourceGroup({ subscriptionId, resourceGroupName });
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

  /** `GET /providers/Microsoft.EventGrid/operations` */
  operationsList(params: CommonParams = {}, options: RequestOptions = {}): Promise<OperationsListResult> {
    return this.send<OperationsListResult>("GET", `${PROVIDER}/operations`, this.query(params), undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes` */
  topicTypesList(params: CommonParams = {}, options: RequestOptions = {}): Promise<TopicTypesListResult> {
    return this.send<TopicTypesListResult>("GET", `${PROVIDER}/topicTypes`, this.query(params), undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}` */
  topicTypesGet(params: TopicTypeParams, options: RequestOptions = {}): Promise<TopicTypeInfo> {
    return this.send<TopicTypeInfo>("GET", buildPath(`${PROVIDER}/topicTypes/{topicTypeName}`, params), this.query(params), undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes` */
  topicTypesListEventTypes(params: TopicTypeParams, options: RequestOptions = {}): Promise<EventTypesListResult> {
    return this.send<EventTypesListResult>("GET", buildPath(`${PROVIDER}/topicTypes/{topicTypeName}/eventTypes`, params), this.query(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains` */
  domainsListBySubscription(params: SubscriptionListParams, options: RequestOptions = {}): Promise<DomainsListResult> {
    return this.send<DomainsListResult>("GET", buildPath(`${SUBSCRIPTION}${PROVIDER}/domains`, params), this.query(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListGlobalBySubscription(params: EventSubscriptionsListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>("GET", buildPath(`${SUBSCRIPTION}${PROVIDER}/eventSubscriptions`, params), this.query(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  eventSubscriptionsListRegionalBySubscription(params: EventSubscriptionsRegionalListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>("GET", buildPath(`${SUBSCRIPTION}${PROVIDER}/locations/{location}/eventSubscriptions`, params), this.query(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListRegionalBySubscriptionForTopicType(params: EventSubscriptionsRegionalByTopicTypeListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>("GET", buildPath(`${SUBSCRIPTION}${PROVIDER}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, params), this.query(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListGlobalBySubscriptionForTopicType(params: EventSubscriptionsByTopicTypeListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>("GET", buildPath(`${SUBSCRIPTION}${PROVIDER}/topicTypes/{topicTypeName}/eventSubscriptions`, params), this.query(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics` */
  topicsListBySubscription(params: SubscriptionListParams, options: RequestOptions = {}): Promise<TopicsListResult> {
    return this.send<TopicsListResult>("GET", buildPath(`${SUBSCRIPTION}${PROVIDER}/topics`, params), this.query(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains` */
  domainsListByResourceGroup(params: ResourceGroupListParams, options: RequestOptions = {}): Promise<DomainsListResult> {
    return this.send<DomainsListResult>("GET", buildPath(`${GROUP_PROVIDER}/domains`, params), this.query(params), undefined, options);
  }

  /** `DELETE .../domains/{domainName}` */
  domainsDelete(params: DomainParams, options: RequestOptions = {}): Promise<undefined> {
    return this.send<undefined>("DELETE", buildPath(DOMAIN_ROOT, params), this.query(params), undefined, options);
  }

  /** `GET .../domains/{domainName}` */
  domainsGet(params: DomainParams, options: RequestOptions = {}): Promise<Domain> {
    return this.send<Domain>("GET", buildPath(DOMAIN_ROOT, params), this.query(params), undefined, options);
  }

  /** `PATCH .../domains/{domainName}` */
  domainsUpdate(params: DomainUpdateParams, options: RequestOptions = {}): Promise<Domain> {
    return this.send<Domain>("PATCH", buildPath(DOMAIN_ROOT, params), this.query(params), params.body, options);
  }

  /** `PUT .../domains/{domainName}` */
  domainsCreateOrUpdate(params: DomainCreateParams, options: RequestOptions = {}): Promise<Domain> {
    return this.send<Domain>("PUT", buildPath(DOMAIN_ROOT, params), this.query(params), params.body, options);
  }

  /** `POST .../domains/{domainName}/listKeys` */
  domainsListSharedAccessKeys(params: DomainParams, options: RequestOptions = {}): Promise<DomainSharedAccessKeys> {
    return this.send<DomainSharedAccessKeys>("POST", buildPath(`${DOMAIN_ROOT}/listKeys`, params), this.query(params), undefined, options);
  }

  /** `POST .../domains/{domainName}/regenerateKey` */
  domainsRegenerateKey(params: DomainRegenerateKeyParams, options: RequestOptions = {}): Promise<DomainSharedAccessKeys> {
    return this.send<DomainSharedAccessKeys>("POST", buildPath(`${DOMAIN_ROOT}/regenerateKey`, params), this.query(params), params.body, options);
  }

  /** `GET .../domains/{domainName}/topics` */
  domainTopicsListByDomain(params: DomainParams & ListQueryParams, options: RequestOptions = {}): Promise<DomainTopicsListResult> {
    return this.send<DomainTopicsListResult>("GET", buildPath(`${DOMAIN_ROOT}/topics`, params), this.query(params), undefined, options);
  }

  /** `DELETE .../domains/{domainName}/topics/{domainTopicName}` */
  domainTopicsDelete(params: DomainTopicParams, options: RequestOptions = {}): Promise<undefined> {
    return this.send<undefined>("DELETE", buildPath(DOMAIN_TOPIC_ROOT, params), this.query(params), undefined, options);
  }

  /** `GET .../domains/{domainName}/topics/{domainTopicName}` */
  domainTopicsGet(params: DomainTopicParams, options: RequestOptions = {}): Promise<DomainTopic> {
    return this.send<DomainTopic>("GET", buildPath(DOMAIN_TOPIC_ROOT, params), this.query(params), undefined, options);
  }

  /** `PUT .../domains/{domainName}/topics/{domainTopicName}` */
  domainTopicsCreateOrUpdate(params: DomainTopicParams, options: RequestOptions = {}): Promise<DomainTopic> {
    return this.send<DomainTopic>("PUT", buildPath(DOMAIN_TOPIC_ROOT, params), this.query(params), undefined, options);
  }

  /** `GET .../domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListByDomainTopic(params: EventSubscriptionsByDomainTopicListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>(
      "GET",
      buildPath(`${DOMAIN_ROOT}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions`, params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListGlobalByResourceGroup(params: EventSubscriptionsByResourceGroupListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>("GET", buildPath(EVENT_SUBSCRIPTION_ROOT, params), this.query(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  eventSubscriptionsListRegionalByResourceGroup(params: EventSubscriptionsRegionalByResourceGroupListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>("GET", buildPath(`${GROUP_PROVIDER}/locations/{location}/eventSubscriptions`, params), this.query(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListRegionalByResourceGroupForTopicType(params: EventSubscriptionsRegionalByResourceGroupTopicTypeListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>("GET", buildPath(`${GROUP_PROVIDER}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, params), this.query(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListGlobalByResourceGroupForTopicType(params: EventSubscriptionsByResourceGroupTopicTypeListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>("GET", buildPath(`${GROUP_PROVIDER}/topicTypes/{topicTypeName}/eventSubscriptions`, params), this.query(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics` */
  topicsListByResourceGroup(params: ResourceGroupListParams, options: RequestOptions = {}): Promise<TopicsListResult> {
    return this.send<TopicsListResult>("GET", buildPath(`${GROUP_PROVIDER}/topics`, params), this.query(params), undefined, options);
  }

  /** `DELETE .../topics/{topicName}` */
  topicsDelete(params: TopicParams, options: RequestOptions = {}): Promise<undefined> {
    return this.send<undefined>("DELETE", buildPath(TOPIC_ROOT, params), this.query(params), undefined, options);
  }

  /** `GET .../topics/{topicName}` */
  topicsGet(params: TopicParams, options: RequestOptions = {}): Promise<Topic> {
    return this.send<Topic>("GET", buildPath(TOPIC_ROOT, params), this.query(params), undefined, options);
  }

  /** `PATCH .../topics/{topicName}` */
  topicsUpdate(params: TopicUpdateParams, options: RequestOptions = {}): Promise<Topic> {
    return this.send<Topic>("PATCH", buildPath(TOPIC_ROOT, params), this.query(params), params.body, options);
  }

  /** `PUT .../topics/{topicName}` */
  topicsCreateOrUpdate(params: TopicCreateParams, options: RequestOptions = {}): Promise<Topic> {
    return this.send<Topic>("PUT", buildPath(TOPIC_ROOT, params), this.query(params), params.body, options);
  }

  /** `POST .../topics/{topicName}/listKeys` */
  topicsListSharedAccessKeys(params: TopicParams, options: RequestOptions = {}): Promise<TopicSharedAccessKeys> {
    return this.send<TopicSharedAccessKeys>("POST", buildPath(`${TOPIC_ROOT}/listKeys`, params), this.query(params), undefined, options);
  }

  /** `POST .../topics/{topicName}/regenerateKey` */
  topicsRegenerateKey(params: TopicRegenerateKeyParams, options: RequestOptions = {}): Promise<TopicSharedAccessKeys> {
    return this.send<TopicSharedAccessKeys>("POST", buildPath(`${TOPIC_ROOT}/regenerateKey`, params), this.query(params), params.body, options);
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListByResource(params: EventSubscriptionsByResourceListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send<EventSubscriptionsListResult>("GET", buildPath(`${RESOURCE_ROOT}/eventSubscriptions`, params), this.query(params), undefined, options);
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes` */
  topicsListEventTypes(params: ProviderResourceParams, options: RequestOptions = {}): Promise<EventTypesListResult> {
    return this.send<EventTypesListResult>("GET", buildPath(`${RESOURCE_ROOT}/eventTypes`, params), this.query(params), undefined, options);
  }

  /** `DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsDelete(params: ScopedEventSubscriptionParams, options: RequestOptions = {}): Promise<undefined> {
    return this.send<undefined>("DELETE", buildPath(SCOPED_SUBSCRIPTION, params), this.query(params), undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsGet(params: ScopedEventSubscriptionParams, options: RequestOptions = {}): Promise<EventSubscription> {
    return this.send<EventSubscription>("GET", buildPath(SCOPED_SUBSCRIPTION, params), this.query(params), undefined, options);
  }

  /** `PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsUpdate(params: ScopedEventSubscriptionUpdateParams, options: RequestOptions = {}): Promise<EventSubscription> {
    return this.send<EventSubscription>("PATCH", buildPath(SCOPED_SUBSCRIPTION, params), this.query(params), params.body, options);
  }

  /** `PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsCreateOrUpdate(params: ScopedEventSubscriptionCreateParams, options: RequestOptions = {}): Promise<EventSubscription> {
    return this.send<EventSubscription>("PUT", buildPath(SCOPED_SUBSCRIPTION, params), this.query(params), params.body, options);
  }

  /** `POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl` */
  eventSubscriptionsGetFullUrl(params: ScopedEventSubscriptionParams, options: RequestOptions = {}): Promise<EventSubscriptionFullUrl> {
    return this.send<EventSubscriptionFullUrl>("POST", buildPath(`${SCOPED_SUBSCRIPTION}/getFullUrl`, params), this.query(params), undefined, options);
  }

  private query(params: QueryParams): Record<string, QueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: params.filter,
      $top: params.top,
      label: params.label,
    };
  }

  private async send<T>(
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
