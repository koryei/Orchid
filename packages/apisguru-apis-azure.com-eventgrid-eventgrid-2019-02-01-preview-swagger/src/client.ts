/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management plane
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

import { RefreshingTokenSource, type TokenSource } from "./auth";
import {
  SecurityError,
  safeBaseUrl,
  safeHeaderName,
  safeHeaderValue,
  safeJsonParse,
  safeJsonStringify,
  safeScope,
  safeSegment,
  scrubSecrets,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P = "/providers/Microsoft.EventGrid";
const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const GP = `${G}${P}`;
const T = `${GP}/topics/{topicName}`;
const D = `${GP}/domains/{domainName}`;
const DT = `${D}/topics/{domainTopicName}`;
const TT = `${P}/topicTypes`;
const ES = `${GP}/eventSubscriptions`;
const R = `${G}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}${P}`;
const SC = `/{scope}${P}/eventSubscriptions/{eventSubscriptionName}`;
const SP = `${S}${P}`;

/** Compact route table: `[HTTP method, path template, operation id]`. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${P}/operations`, "Operations_List"],
  ["GET", TT, "TopicTypes_List"],
  ["GET", `${TT}/{topicTypeName}`, "TopicTypes_Get"],
  ["GET", `${TT}/{topicTypeName}/eventTypes`, "TopicTypes_ListEventTypes"],
  ["GET", `${SP}/domains`, "Domains_ListBySubscription"],
  ["GET", `${SP}/eventSubscriptions`, "EventSubscriptions_ListGlobalBySubscription"],
  ["GET", `${SP}/locations/{location}/eventSubscriptions`, "EventSubscriptions_ListRegionalBySubscription"],
  ["GET", `${SP}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, "EventSubscriptions_ListRegionalBySubscriptionForTopicType"],
  ["GET", `${SP}/topicTypes/{topicTypeName}/eventSubscriptions`, "EventSubscriptions_ListGlobalBySubscriptionForTopicType"],
  ["GET", `${SP}/topics`, "Topics_ListBySubscription"],
  ["GET", `${GP}/domains`, "Domains_ListByResourceGroup"],
  ["DELETE", D, "Domains_Delete"],
  ["GET", D, "Domains_Get"],
  ["PATCH", D, "Domains_Update"],
  ["PUT", D, "Domains_CreateOrUpdate"],
  ["POST", `${D}/listKeys`, "Domains_ListSharedAccessKeys"],
  ["POST", `${D}/regenerateKey`, "Domains_RegenerateKey"],
  ["GET", `${D}/topics`, "DomainTopics_ListByDomain"],
  ["DELETE", DT, "DomainTopics_Delete"],
  ["GET", DT, "DomainTopics_Get"],
  ["PUT", DT, "DomainTopics_CreateOrUpdate"],
  ["GET", `${D}/topics/{topicName}${P}/eventSubscriptions`, "EventSubscriptions_ListByDomainTopic"],
  ["GET", ES, "EventSubscriptions_ListGlobalByResourceGroup"],
  ["GET", `${GP}/locations/{location}/eventSubscriptions`, "EventSubscriptions_ListRegionalByResourceGroup"],
  ["GET", `${GP}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, "EventSubscriptions_ListRegionalByResourceGroupForTopicType"],
  ["GET", `${GP}/topicTypes/{topicTypeName}/eventSubscriptions`, "EventSubscriptions_ListGlobalByResourceGroupForTopicType"],
  ["GET", `${GP}/topics`, "Topics_ListByResourceGroup"],
  ["DELETE", T, "Topics_Delete"],
  ["GET", T, "Topics_Get"],
  ["PATCH", T, "Topics_Update"],
  ["PUT", T, "Topics_CreateOrUpdate"],
  ["POST", `${T}/listKeys`, "Topics_ListSharedAccessKeys"],
  ["POST", `${T}/regenerateKey`, "Topics_RegenerateKey"],
  ["GET", `${R}/eventSubscriptions`, "EventSubscriptions_ListByResource"],
  ["GET", `${R}/eventTypes`, "Topics_ListEventTypes"],
  ["DELETE", SC, "EventSubscriptions_Delete"],
  ["GET", SC, "EventSubscriptions_Get"],
  ["PATCH", SC, "EventSubscriptions_Update"],
  ["PUT", SC, "EventSubscriptions_CreateOrUpdate"],
  ["POST", `${SC}/getFullUrl`, "EventSubscriptions_GetFullUrl"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

/** Error thrown when the caller aborts before or during a request. */
export class AbortError extends Error {
  constructor(message = "The request was aborted") {
    super(message);
    this.name = "AbortError";
  }
}

interface QueryParams extends CommonParams, EventSubscriptionListQueryParams {}

function fail(message: string): never {
  throw new Error(message);
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

function buildPath(template: string, params: object): string {
  const values = params as Record<string, string | undefined>;
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) =>
    name === "scope" ? safeScope(values[name]) : safeSegment(values[name], name)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (!text) {
    return undefined;
  }
  if (ok) {
    return safeJsonParse(text, "response");
  }
  try {
    return safeJsonParse(text, "error response");
  } catch (error) {
    if (error instanceof SecurityError && error.message.startsWith("Prototype pollution")) {
      throw error;
    }
    return text;
  }
}

/** Parse a `Retry-After` header expressed either in seconds or as an HTTP date. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Number(trimmed) * 1000);
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return undefined;
  }
  return Math.max(0, at - now);
}

/**
 * Typed client for the Azure Event Grid management plane.
 *
 * Hardened against SSRF origin overrides, path traversal, prototype
 * pollution, CRLF header injection, and auth-token leakage in errors.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const topics = await client.topicsListByResourceGroup({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenSource: TokenSource | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = safeBaseUrl(options.baseUrl ?? "https://management.azure.com");
    this.baseUrl = base.toString().replace(/\/$/, "");
    this.origin = base.origin;
    this.apiVersion = options.apiVersion ?? "2019-02-01-preview";
    this.accessToken = options.accessToken;
    this.tokenSource = options.tokenSource;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/")) {
      fail("Endpoint path must be absolute");
    }
    if (/^\/\//.test(path) || /[\\\u0000-\u001f\u007f]/.test(path)) {
      fail("Unsafe endpoint path");
    }
    const url = new URL(`${this.baseUrl}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      fail(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      fail("URL origin mismatch (SSRF blocked)");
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
    return this.send("GET", `${P}/operations`, params, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes` */
  topicTypesList(params: CommonParams = {}, options: RequestOptions = {}): Promise<TopicTypesListResult> {
    return this.send("GET", TT, params, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}` */
  topicTypesGet(params: TopicTypeParams, options: RequestOptions = {}): Promise<TopicTypeInfo> {
    return this.send("GET", `${TT}/{topicTypeName}`, params, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes` */
  topicTypesListEventTypes(params: TopicTypeParams, options: RequestOptions = {}): Promise<EventTypesListResult> {
    return this.send("GET", `${TT}/{topicTypeName}/eventTypes`, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains` */
  domainsListBySubscription(params: SubscriptionListParams, options: RequestOptions = {}): Promise<DomainsListResult> {
    return this.send("GET", `${SP}/domains`, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListGlobalBySubscription(params: EventSubscriptionsListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", `${SP}/eventSubscriptions`, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  eventSubscriptionsListRegionalBySubscription(params: EventSubscriptionsRegionalListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", `${SP}/locations/{location}/eventSubscriptions`, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListRegionalBySubscriptionForTopicType(params: EventSubscriptionsRegionalByTopicTypeListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", `${SP}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListGlobalBySubscriptionForTopicType(params: EventSubscriptionsByTopicTypeListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", `${SP}/topicTypes/{topicTypeName}/eventSubscriptions`, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics` */
  topicsListBySubscription(params: SubscriptionListParams, options: RequestOptions = {}): Promise<TopicsListResult> {
    return this.send("GET", `${SP}/topics`, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains` */
  domainsListByResourceGroup(params: ResourceGroupListParams, options: RequestOptions = {}): Promise<DomainsListResult> {
    return this.send("GET", `${GP}/domains`, params, options);
  }

  /** `DELETE .../domains/{domainName}` */
  domainsDelete(params: DomainParams, options: RequestOptions = {}): Promise<undefined> {
    return this.send("DELETE", D, params, options);
  }

  /** `GET .../domains/{domainName}` */
  domainsGet(params: DomainParams, options: RequestOptions = {}): Promise<Domain> {
    return this.send("GET", D, params, options);
  }

  /** `PATCH .../domains/{domainName}` */
  domainsUpdate(params: DomainUpdateParams, options: RequestOptions = {}): Promise<Domain> {
    return this.send("PATCH", D, params, options, params.body);
  }

  /** `PUT .../domains/{domainName}` */
  domainsCreateOrUpdate(params: DomainCreateParams, options: RequestOptions = {}): Promise<Domain> {
    return this.send("PUT", D, params, options, params.body);
  }

  /** `POST .../domains/{domainName}/listKeys` */
  domainsListSharedAccessKeys(params: DomainParams, options: RequestOptions = {}): Promise<DomainSharedAccessKeys> {
    return this.send("POST", `${D}/listKeys`, params, options);
  }

  /** `POST .../domains/{domainName}/regenerateKey` */
  domainsRegenerateKey(params: DomainRegenerateKeyParams, options: RequestOptions = {}): Promise<DomainSharedAccessKeys> {
    return this.send("POST", `${D}/regenerateKey`, params, options, params.body);
  }

  /** `GET .../domains/{domainName}/topics` */
  domainTopicsListByDomain(params: DomainParams & ListQueryParams, options: RequestOptions = {}): Promise<DomainTopicsListResult> {
    return this.send("GET", `${D}/topics`, params, options);
  }

  /** `DELETE .../domains/{domainName}/topics/{domainTopicName}` */
  domainTopicsDelete(params: DomainTopicParams, options: RequestOptions = {}): Promise<undefined> {
    return this.send("DELETE", DT, params, options);
  }

  /** `GET .../domains/{domainName}/topics/{domainTopicName}` */
  domainTopicsGet(params: DomainTopicParams, options: RequestOptions = {}): Promise<DomainTopic> {
    return this.send("GET", DT, params, options);
  }

  /** `PUT .../domains/{domainName}/topics/{domainTopicName}` */
  domainTopicsCreateOrUpdate(params: DomainTopicParams, options: RequestOptions = {}): Promise<DomainTopic> {
    return this.send("PUT", DT, params, options);
  }

  /** `GET .../domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListByDomainTopic(params: EventSubscriptionsByDomainTopicListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", `${D}/topics/{topicName}${P}/eventSubscriptions`, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListGlobalByResourceGroup(params: EventSubscriptionsByResourceGroupListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", ES, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  eventSubscriptionsListRegionalByResourceGroup(params: EventSubscriptionsRegionalByResourceGroupListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", `${GP}/locations/{location}/eventSubscriptions`, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListRegionalByResourceGroupForTopicType(params: EventSubscriptionsRegionalByResourceGroupTopicTypeListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", `${GP}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListGlobalByResourceGroupForTopicType(params: EventSubscriptionsByResourceGroupTopicTypeListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", `${GP}/topicTypes/{topicTypeName}/eventSubscriptions`, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics` */
  topicsListByResourceGroup(params: ResourceGroupListParams, options: RequestOptions = {}): Promise<TopicsListResult> {
    return this.send("GET", `${GP}/topics`, params, options);
  }

  /** `DELETE .../topics/{topicName}` */
  topicsDelete(params: TopicParams, options: RequestOptions = {}): Promise<undefined> {
    return this.send("DELETE", T, params, options);
  }

  /** `GET .../topics/{topicName}` */
  topicsGet(params: TopicParams, options: RequestOptions = {}): Promise<Topic> {
    return this.send("GET", T, params, options);
  }

  /** `PATCH .../topics/{topicName}` */
  topicsUpdate(params: TopicUpdateParams, options: RequestOptions = {}): Promise<Topic> {
    return this.send("PATCH", T, params, options, params.body);
  }

  /** `PUT .../topics/{topicName}` */
  topicsCreateOrUpdate(params: TopicCreateParams, options: RequestOptions = {}): Promise<Topic> {
    return this.send("PUT", T, params, options, params.body);
  }

  /** `POST .../topics/{topicName}/listKeys` */
  topicsListSharedAccessKeys(params: TopicParams, options: RequestOptions = {}): Promise<TopicSharedAccessKeys> {
    return this.send("POST", `${T}/listKeys`, params, options);
  }

  /** `POST .../topics/{topicName}/regenerateKey` */
  topicsRegenerateKey(params: TopicRegenerateKeyParams, options: RequestOptions = {}): Promise<TopicSharedAccessKeys> {
    return this.send("POST", `${T}/regenerateKey`, params, options, params.body);
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListByResource(params: EventSubscriptionsByResourceListParams, options: RequestOptions = {}): Promise<EventSubscriptionsListResult> {
    return this.send("GET", `${R}/eventSubscriptions`, params, options);
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes` */
  topicsListEventTypes(params: ProviderResourceParams, options: RequestOptions = {}): Promise<EventTypesListResult> {
    return this.send("GET", `${R}/eventTypes`, params, options);
  }

  /** `DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsDelete(params: ScopedEventSubscriptionParams, options: RequestOptions = {}): Promise<undefined> {
    return this.send("DELETE", SC, params, options);
  }

  /** `GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsGet(params: ScopedEventSubscriptionParams, options: RequestOptions = {}): Promise<EventSubscription> {
    return this.send("GET", SC, params, options);
  }

  /** `PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsUpdate(params: ScopedEventSubscriptionUpdateParams, options: RequestOptions = {}): Promise<EventSubscription> {
    return this.send("PATCH", SC, params, options, params.body);
  }

  /** `PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsCreateOrUpdate(params: ScopedEventSubscriptionCreateParams, options: RequestOptions = {}): Promise<EventSubscription> {
    return this.send("PUT", SC, params, options, params.body);
  }

  /** `POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl` */
  eventSubscriptionsGetFullUrl(params: ScopedEventSubscriptionParams, options: RequestOptions = {}): Promise<EventSubscriptionFullUrl> {
    return this.send("POST", `${SC}/getFullUrl`, params, options);
  }

  /** Scrub this client's credentials out of any message before it escapes. */
  private redact(message: string, extra?: string): string {
    const secrets: (string | undefined)[] = [this.accessToken, extra];
    for (const value of Object.values(this.headers)) {
      secrets.push(value);
    }
    return scrubSecrets(message, secrets);
  }

  private async buildHeaders(): Promise<Headers> {
    const headers = new Headers({ Accept: "application/json" });
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(safeHeaderName(key), safeHeaderValue(key, value));
    }
    const token = this.accessToken ?? (this.tokenSource ? await this.tokenSource.getToken() : undefined);
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${safeHeaderValue("Authorization", token)}`);
    }
    return headers;
  }

  private async send<T>(method: string, template: string, params: QueryParams, options: RequestOptions, body?: unknown): Promise<T> {
    const signal = options.signal;
    if (signal?.aborted) {
      throw new AbortError();
    }
    const path = buildPath(template, params);
    const url = this.buildUrl(path, {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: params.filter,
      $top: params.top,
      label: params.label,
    });
    const serialized = body === undefined ? undefined : safeJsonStringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      let delay = Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
      try {
        const headers = await this.buildHeaders();
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serialized !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = serialized;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
        if (retryAfter !== undefined) {
          delay = Math.min(retryAfter, this.maxDelayMs);
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(delay);
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted) {
          throw new AbortError(this.redact(errorText(error)));
        }
        if (attempt >= this.maxRetries) {
          throw new Error(this.redact(errorText(error)));
        }
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
      await sleep(delay);
    }
  }
}

/** HTTP statuses that are retried with backoff. */
const RETRYABLE = [429, 502, 503, 504];

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Convenience factory for a single-flight rotating token source. */
export function createTokenSource(refresh: () => Promise<string>, initialToken?: string): RefreshingTokenSource {
  return new RefreshingTokenSource({ refresh, initialToken });
}

export { RefreshingTokenSource, type TokenSource };
