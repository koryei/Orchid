/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2019-06-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.EventGrid/operations", operationId: "Operations_List" },
  { method: "GET", path: "/providers/Microsoft.EventGrid/topicTypes", operationId: "TopicTypes_List" },
  { method: "GET", path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}", operationId: "TopicTypes_Get" },
  {
    method: "GET",
    path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
    operationId: "TopicTypes_ListEventTypes",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains",
    operationId: "Domains_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics",
    operationId: "Topics_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains",
    operationId: "Domains_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
    operationId: "Domains_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
    operationId: "Domains_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
    operationId: "Domains_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
    operationId: "Domains_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/listKeys",
    operationId: "Domains_ListSharedAccessKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/regenerateKey",
    operationId: "Domains_RegenerateKey",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics",
    operationId: "DomainTopics_ListByDomain",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
    operationId: "DomainTopics_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
    operationId: "DomainTopics_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
    operationId: "DomainTopics_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListByDomainTopic",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
    operationId: "Topics_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys",
    operationId: "Topics_ListSharedAccessKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey",
    operationId: "Topics_RegenerateKey",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListByResource",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
    operationId: "Topics_ListEventTypes",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_Get",
  },
  {
    method: "PATCH",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_Update",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
    operationId: "EventSubscriptions_GetFullUrl",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base definition of an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Azure resource that carries a location and tags. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Retry policy of an event subscription. */
export interface RetryPolicy {
  readonly eventTimeToLiveInMinutes?: number;
  readonly maxDeliveryAttempts?: number;
}

/** Advanced filter applied to an event subscription. */
export interface AdvancedFilter {
  readonly key?: string;
  readonly operatorType: string;
  readonly value?: boolean | number;
  readonly values?: readonly (string | number)[];
}

/** Filter for an event subscription. */
export interface EventSubscriptionFilter {
  readonly advancedFilters?: readonly AdvancedFilter[];
  readonly includedEventTypes?: readonly string[];
  readonly isSubjectCaseSensitive?: boolean;
  readonly subjectBeginsWith?: string;
  readonly subjectEndsWith?: string;
}

/** Dead letter destination of an event subscription. */
export interface DeadLetterDestination {
  readonly endpointType: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Destination of an event subscription. */
export interface EventSubscriptionDestination {
  readonly endpointType: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Properties of an event subscription. */
export interface EventSubscriptionProperties {
  readonly deadLetterDestination?: DeadLetterDestination;
  readonly destination?: EventSubscriptionDestination;
  readonly expirationTimeUtc?: string;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly provisioningState?: string;
  readonly retryPolicy?: RetryPolicy;
  readonly topic?: string;
}

/** Event subscription resource. */
export interface EventSubscription extends Resource {
  readonly properties?: EventSubscriptionProperties;
}

/** Mutable subset of an event subscription. */
export interface EventSubscriptionUpdateParameters {
  readonly deadLetterDestination?: DeadLetterDestination;
  readonly destination?: EventSubscriptionDestination;
  readonly expirationTimeUtc?: string;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly retryPolicy?: RetryPolicy;
}

/** Wire payload accepted when creating or updating an event subscription. */
export interface EventSubscriptionPayload extends Resource {
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Wire payload accepted when updating an event subscription. */
export interface EventSubscriptionUpdatePayload {
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Full endpoint URL of an event subscription. */
export interface EventSubscriptionFullUrl {
  readonly endpointUrl?: string;
}

/** Properties of an event type. */
export interface EventTypeProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly isInDefaultSet?: boolean;
  readonly schemaUrl?: string;
}

/** Event type of a topic or topic type. */
export interface EventType extends Resource {
  readonly properties?: EventTypeProperties;
}

/** Properties of a topic type. */
export interface TopicTypeProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly provider?: string;
  readonly provisioningState?: string;
  readonly resourceRegionType?: string;
  readonly supportedLocations?: readonly string[];
}

/** Topic type metadata. */
export interface TopicTypeInfo extends Resource {
  readonly properties?: TopicTypeProperties;
}

/** Properties of a topic. */
export interface TopicProperties {
  readonly endpoint?: string;
  readonly provisioningState?: string;
}

/** Event Grid topic. */
export interface Topic extends TrackedResource {
  readonly properties?: TopicProperties;
}

/** Properties of a domain. */
export interface DomainProperties {
  readonly endpoint?: string;
  readonly provisioningState?: string;
}

/** Event Grid domain. */
export interface Domain extends TrackedResource {
  readonly properties?: DomainProperties;
}

/** Topic inside a domain. */
export interface DomainTopic extends Resource {
  readonly properties?: { readonly provisioningState?: string };
}

/** Tags-only update payload. */
export interface TagsUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Key regeneration request. */
export interface RegenerateKeyRequest {
  readonly keyName: string;
}

/** Shared access keys of a topic or domain. */
export interface SharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** Display metadata of an operation. */
export interface OperationInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation of the Event Grid resource provider. */
export interface Operation {
  readonly display?: OperationInfo;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Generic paginated list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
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
  readonly signal?: AbortSignal;
}

/** OData paging/filtering parameters shared by every list operation. */
export interface ListParams {
  readonly filter?: string;
  readonly top?: number;
  readonly apiVersion?: string;
}

/** Parameters addressing an Azure subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters addressing a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters addressing a topic or domain inside a resource group. */
export interface NamedResourceParams extends ResourceGroupParams {
  readonly apiVersion?: string;
}

/** Parameters addressing a topic. */
export interface TopicParams extends NamedResourceParams {
  readonly topicName: string;
}

/** Parameters addressing a domain. */
export interface DomainParams extends NamedResourceParams {
  readonly domainName: string;
}

/** Parameters addressing a topic inside a domain. */
export interface DomainTopicParams extends DomainParams {
  readonly domainTopicName: string;
}

/** Parameters addressing an event subscription by scope. */
export interface ScopeEventSubscriptionParams {
  readonly scope: string;
  readonly eventSubscriptionName: string;
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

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

function scopeSegment(scope: string): string {
  if (scope.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  if (CONTROL_CHARS.test(scope)) {
    throw new Error("Invalid control character in path parameter: scope");
  }
  if (/(^|\/)\.\.(\/|$)/.test(scope)) {
    throw new Error("Path traversal rejected in path parameter: scope");
  }
  return scope.replace(/^\/+|\/+$/g, "");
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

const subBase = (subscriptionId: string): string =>
  `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;

const rgBase = (subscriptionId: string, resourceGroupName: string): string =>
  `${subBase(subscriptionId)}/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}`;

const domainsBase = (subscriptionId: string, resourceGroupName: string, domainName: string): string =>
  `${rgBase(subscriptionId, resourceGroupName)}/providers/Microsoft.EventGrid/domains/${encodeSegment(domainName, "domainName")}`;

const topicsBase = (subscriptionId: string, resourceGroupName: string, topicName: string): string =>
  `${rgBase(subscriptionId, resourceGroupName)}/providers/Microsoft.EventGrid/topics/${encodeSegment(topicName, "topicName")}`;

const scopedSubscription = (scope: string, eventSubscriptionName: string): string =>
  `/${scopeSegment(scope)}/providers/Microsoft.EventGrid/eventSubscriptions/${encodeSegment(
    eventSubscriptionName,
    "eventSubscriptionName"
  )}`;

/**
 * Typed client for the Azure Event Grid management API.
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

  // --- Operations & topic types -------------------------------------------

  /** `GET /providers/Microsoft.EventGrid/operations` */
  operationsList(params: ListParams = {}, options: RequestOptions = {}): Promise<ListResult<Operation>> {
    return this.request("GET", "/providers/Microsoft.EventGrid/operations", this.query(params), undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes` */
  topicTypesList(params: ListParams = {}, options: RequestOptions = {}): Promise<ListResult<TopicTypeInfo>> {
    return this.request("GET", "/providers/Microsoft.EventGrid/topicTypes", this.query(params), undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}` */
  topicTypesGet(
    params: { topicTypeName: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<TopicTypeInfo> {
    return this.request(
      "GET",
      `/providers/Microsoft.EventGrid/topicTypes/${encodeSegment(params.topicTypeName, "topicTypeName")}`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes` */
  topicTypesListEventTypes(
    params: { topicTypeName: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ListResult<EventType>> {
    return this.request(
      "GET",
      `/providers/Microsoft.EventGrid/topicTypes/${encodeSegment(params.topicTypeName, "topicTypeName")}/eventTypes`,
      this.query(params),
      undefined,
      options
    );
  }

  // --- Domains ------------------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains` */
  domainsListBySubscription(
    params: SubscriptionParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Domain>> {
    return this.request(
      "GET",
      `${subBase(params.subscriptionId)}/providers/Microsoft.EventGrid/domains`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains` */
  domainsListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Domain>> {
    return this.request(
      "GET",
      `${rgBase(params.subscriptionId, params.resourceGroupName)}/providers/Microsoft.EventGrid/domains`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../domains/{domainName}` */
  domainsGet(params: DomainParams, options: RequestOptions = {}): Promise<Domain> {
    return this.request(
      "GET",
      domainsBase(params.subscriptionId, params.resourceGroupName, params.domainName),
      this.query(params),
      undefined,
      options
    );
  }

  /** `PUT .../domains/{domainName}` */
  domainsCreateOrUpdate(params: DomainParams, body: Domain, options: RequestOptions = {}): Promise<Domain> {
    return this.request(
      "PUT",
      domainsBase(params.subscriptionId, params.resourceGroupName, params.domainName),
      this.query(params),
      body,
      options
    );
  }

  /** `PATCH .../domains/{domainName}` */
  domainsUpdate(
    params: DomainParams,
    body: TagsUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Domain> {
    return this.request(
      "PATCH",
      domainsBase(params.subscriptionId, params.resourceGroupName, params.domainName),
      this.query(params),
      body,
      options
    );
  }

  /** `DELETE .../domains/{domainName}` */
  domainsDelete(params: DomainParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      domainsBase(params.subscriptionId, params.resourceGroupName, params.domainName),
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../domains/{domainName}/listKeys` */
  domainsListSharedAccessKeys(params: DomainParams, options: RequestOptions = {}): Promise<SharedAccessKeys> {
    return this.request(
      "POST",
      `${domainsBase(params.subscriptionId, params.resourceGroupName, params.domainName)}/listKeys`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../domains/{domainName}/regenerateKey` */
  domainsRegenerateKey(
    params: DomainParams,
    body: RegenerateKeyRequest,
    options: RequestOptions = {}
  ): Promise<SharedAccessKeys> {
    return this.request(
      "POST",
      `${domainsBase(params.subscriptionId, params.resourceGroupName, params.domainName)}/regenerateKey`,
      this.query(params),
      body,
      options
    );
  }

  // --- Domain topics ------------------------------------------------------

  /** `GET .../domains/{domainName}/topics` */
  domainTopicsListByDomain(
    params: DomainParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<DomainTopic>> {
    return this.request(
      "GET",
      `${domainsBase(params.subscriptionId, params.resourceGroupName, params.domainName)}/topics`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../domains/{domainName}/topics/{domainTopicName}` */
  domainTopicsGet(params: DomainTopicParams, options: RequestOptions = {}): Promise<DomainTopic> {
    return this.request(
      "GET",
      this.domainTopicPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `PUT .../domains/{domainName}/topics/{domainTopicName}` */
  domainTopicsCreateOrUpdate(params: DomainTopicParams, options: RequestOptions = {}): Promise<DomainTopic> {
    return this.request(
      "PUT",
      this.domainTopicPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `DELETE .../domains/{domainName}/topics/{domainTopicName}` */
  domainTopicsDelete(params: DomainTopicParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.domainTopicPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  private domainTopicPath(params: DomainTopicParams): string {
    return (
      `${domainsBase(params.subscriptionId, params.resourceGroupName, params.domainName)}` +
      `/topics/${encodeSegment(params.domainTopicName, "domainTopicName")}`
    );
  }

  // --- Topics -------------------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics` */
  topicsListBySubscription(
    params: SubscriptionParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Topic>> {
    return this.request(
      "GET",
      `${subBase(params.subscriptionId)}/providers/Microsoft.EventGrid/topics`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics` */
  topicsListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Topic>> {
    return this.request(
      "GET",
      `${rgBase(params.subscriptionId, params.resourceGroupName)}/providers/Microsoft.EventGrid/topics`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../topics/{topicName}` */
  topicsGet(params: TopicParams, options: RequestOptions = {}): Promise<Topic> {
    return this.request(
      "GET",
      topicsBase(params.subscriptionId, params.resourceGroupName, params.topicName),
      this.query(params),
      undefined,
      options
    );
  }

  /** `PUT .../topics/{topicName}` */
  topicsCreateOrUpdate(params: TopicParams, body: Topic, options: RequestOptions = {}): Promise<Topic> {
    return this.request(
      "PUT",
      topicsBase(params.subscriptionId, params.resourceGroupName, params.topicName),
      this.query(params),
      body,
      options
    );
  }

  /** `PATCH .../topics/{topicName}` */
  topicsUpdate(params: TopicParams, body: TagsUpdateParameters, options: RequestOptions = {}): Promise<Topic> {
    return this.request(
      "PATCH",
      topicsBase(params.subscriptionId, params.resourceGroupName, params.topicName),
      this.query(params),
      body,
      options
    );
  }

  /** `DELETE .../topics/{topicName}` */
  topicsDelete(params: TopicParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      topicsBase(params.subscriptionId, params.resourceGroupName, params.topicName),
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../topics/{topicName}/listKeys` */
  topicsListSharedAccessKeys(params: TopicParams, options: RequestOptions = {}): Promise<SharedAccessKeys> {
    return this.request(
      "POST",
      `${topicsBase(params.subscriptionId, params.resourceGroupName, params.topicName)}/listKeys`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../topics/{topicName}/regenerateKey` */
  topicsRegenerateKey(
    params: TopicParams,
    body: RegenerateKeyRequest,
    options: RequestOptions = {}
  ): Promise<SharedAccessKeys> {
    return this.request(
      "POST",
      `${topicsBase(params.subscriptionId, params.resourceGroupName, params.topicName)}/regenerateKey`,
      this.query(params),
      body,
      options
    );
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes` */
  topicsListEventTypes(
    params: ResourceGroupParams & {
      providerNamespace: string;
      resourceTypeName: string;
      resourceName: string;
      apiVersion?: string;
    },
    options: RequestOptions = {}
  ): Promise<ListResult<EventType>> {
    const path = `${this.resourceScopedPath(params)}/providers/Microsoft.EventGrid/eventTypes`;
    return this.request("GET", path, this.query(params), undefined, options);
  }

  // --- Event subscriptions ------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListGlobalBySubscription(
    params: SubscriptionParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${subBase(params.subscriptionId)}/providers/Microsoft.EventGrid/eventSubscriptions`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  eventSubscriptionsListRegionalBySubscription(
    params: SubscriptionParams & ListParams & { location: string },
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${subBase(params.subscriptionId)}/providers/Microsoft.EventGrid/locations/${encodeSegment(
        params.location,
        "location"
      )}/eventSubscriptions`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListRegionalBySubscriptionForTopicType(
    params: SubscriptionParams & ListParams & { location: string; topicTypeName: string },
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${subBase(params.subscriptionId)}/providers/Microsoft.EventGrid/locations/${encodeSegment(
        params.location,
        "location"
      )}/topicTypes/${encodeSegment(params.topicTypeName, "topicTypeName")}/eventSubscriptions`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListGlobalBySubscriptionForTopicType(
    params: SubscriptionParams & ListParams & { topicTypeName: string },
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${subBase(params.subscriptionId)}/providers/Microsoft.EventGrid/topicTypes/${encodeSegment(
        params.topicTypeName,
        "topicTypeName"
      )}/eventSubscriptions`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListGlobalByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${rgBase(params.subscriptionId, params.resourceGroupName)}/providers/Microsoft.EventGrid/eventSubscriptions`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  eventSubscriptionsListRegionalByResourceGroup(
    params: ResourceGroupParams & ListParams & { location: string },
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${rgBase(params.subscriptionId, params.resourceGroupName)}/providers/Microsoft.EventGrid/locations/${encodeSegment(
        params.location,
        "location"
      )}/eventSubscriptions`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListRegionalByResourceGroupForTopicType(
    params: ResourceGroupParams & ListParams & { location: string; topicTypeName: string },
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${rgBase(params.subscriptionId, params.resourceGroupName)}/providers/Microsoft.EventGrid/locations/${encodeSegment(
        params.location,
        "location"
      )}/topicTypes/${encodeSegment(params.topicTypeName, "topicTypeName")}/eventSubscriptions`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListGlobalByResourceGroupForTopicType(
    params: ResourceGroupParams & ListParams & { topicTypeName: string },
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${rgBase(params.subscriptionId, params.resourceGroupName)}/providers/Microsoft.EventGrid/topicTypes/${encodeSegment(
        params.topicTypeName,
        "topicTypeName"
      )}/eventSubscriptions`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListByDomainTopic(
    params: ResourceGroupParams & ListParams & { domainName: string; topicName: string },
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path =
      `${domainsBase(params.subscriptionId, params.resourceGroupName, params.domainName)}` +
      `/topics/${encodeSegment(params.topicName, "topicName")}/providers/Microsoft.EventGrid/eventSubscriptions`;
    return this.request("GET", path, this.query(params), undefined, options);
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListByResource(
    params: ResourceGroupParams & ListParams & {
      providerNamespace: string;
      resourceTypeName: string;
      resourceName: string;
    },
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = `${this.resourceScopedPath(params)}/providers/Microsoft.EventGrid/eventSubscriptions`;
    return this.request("GET", path, this.query(params), undefined, options);
  }

  private resourceScopedPath(params: {
    subscriptionId: string;
    resourceGroupName: string;
    providerNamespace: string;
    resourceTypeName: string;
    resourceName: string;
  }): string {
    return (
      `${rgBase(params.subscriptionId, params.resourceGroupName)}/providers/` +
      `${encodeSegment(params.providerNamespace, "providerNamespace")}/` +
      `${encodeSegment(params.resourceTypeName, "resourceTypeName")}/` +
      `${encodeSegment(params.resourceName, "resourceName")}`
    );
  }

  /** `GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsGet(
    params: ScopeEventSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request(
      "GET",
      scopedSubscription(params.scope, params.eventSubscriptionName),
      this.query(params),
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsCreateOrUpdate(
    params: ScopeEventSubscriptionParams,
    body: EventSubscriptionPayload,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request(
      "PUT",
      scopedSubscription(params.scope, params.eventSubscriptionName),
      this.query(params),
      body,
      options
    );
  }

  /** `PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsUpdate(
    params: ScopeEventSubscriptionParams,
    body: EventSubscriptionUpdatePayload,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request(
      "PATCH",
      scopedSubscription(params.scope, params.eventSubscriptionName),
      this.query(params),
      body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsDelete(params: ScopeEventSubscriptionParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      scopedSubscription(params.scope, params.eventSubscriptionName),
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl` */
  eventSubscriptionsGetFullUrl(
    params: ScopeEventSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionFullUrl> {
    return this.request(
      "POST",
      `${scopedSubscription(params.scope, params.eventSubscriptionName)}/getFullUrl`,
      this.query(params),
      undefined,
      options
    );
  }

  private query(params: { apiVersion?: string; filter?: string; top?: number }): Record<string, QueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: params.filter,
      $top: params.top,
    };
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
