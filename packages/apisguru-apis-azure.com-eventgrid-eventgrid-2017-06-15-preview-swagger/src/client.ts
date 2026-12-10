/**
 * Zero-dependency TypeScript SDK for the Azure EventGrid Management Client
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2017-06-15-preview-swagger`).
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
  {
    method: "GET",
    path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}",
    operationId: "TopicTypes_Get",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
    operationId: "TopicTypes_ListEventTypes",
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
    operationId: "EventSubscriptions_Create",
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

/** Provisioning state shared by topics, topic types and event subscriptions. */
export type ProvisioningState =
  | "Creating"
  | "Updating"
  | "Deleting"
  | "Succeeded"
  | "Canceled"
  | "Failed";

/** Region type of a topic type resource. */
export type ResourceRegionType = "RegionalResource" | "GlobalResource";

/** Origin of an EventGrid resource provider operation. */
export type OperationOrigin = "User" | "System" | "UserAndSystem";

/** Type of an event subscription destination. */
export type EndpointType = "WebHook";

/** Display metadata of one EventGrid RP operation. */
export interface OperationInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One available EventGrid resource provider operation. */
export interface Operation {
  readonly display?: OperationInfo;
  readonly name?: string;
  readonly origin?: OperationOrigin;
  readonly properties?: Record<string, unknown>;
}

/** Result of the List Operations operation. */
export interface OperationsListResult {
  readonly value?: readonly Operation[];
}

/** Properties of a topic type. */
export interface TopicTypeProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly provider?: string;
  readonly provisioningState?: ProvisioningState;
  readonly resourceRegionType?: ResourceRegionType;
}

/** Properties of a topic type info resource. */
export interface TopicTypeInfo {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TopicTypeProperties;
}

/** Result of the List Topic Types operation. */
export interface TopicTypesListResult {
  readonly value?: readonly TopicTypeInfo[];
}

/** Properties of an event type. */
export interface EventTypeProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly schemaUrl?: string;
}

/** Event type for a subject under a topic. */
export interface EventType {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: EventTypeProperties;
}

/** Result of the List Event Types operation. */
export interface EventTypesListResult {
  readonly value?: readonly EventType[];
}

/** Properties of an EventGrid topic. */
export interface TopicProperties {
  readonly endpoint?: string;
  readonly provisioningState?: ProvisioningState;
}

/** An EventGrid topic resource. */
export interface Topic {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties?: TopicProperties;
}

/** Result of the List Topics operation. */
export interface TopicsListResult {
  readonly value?: readonly Topic[];
}

/** Shared access keys of a topic. */
export interface TopicSharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** Request body used to regenerate one topic shared access key. */
export interface TopicRegenerateKeyRequest {
  readonly keyName: string;
}

/** Properties of an event subscription destination. */
export interface EventSubscriptionDestinationProperties {
  readonly endpointBaseUrl?: string;
  readonly endpointUrl?: string;
}

/** Destination of an event subscription. */
export interface EventSubscriptionDestination {
  readonly endpointType?: EndpointType;
  readonly properties?: EventSubscriptionDestinationProperties;
}

/** Filter applied to an event subscription. */
export interface EventSubscriptionFilter {
  readonly includedEventTypes?: readonly string[];
  readonly isSubjectCaseSensitive?: boolean;
  readonly subjectBeginsWith?: string;
  readonly subjectEndsWith?: string;
}

/** Properties of an event subscription. */
export interface EventSubscriptionProperties {
  readonly destination?: EventSubscriptionDestination;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly provisioningState?: ProvisioningState;
  readonly topic?: string;
}

/** An event subscription resource. */
export interface EventSubscription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: EventSubscriptionProperties;
}

/** Properties accepted when updating an event subscription. */
export interface EventSubscriptionUpdateParameters {
  readonly destination?: EventSubscriptionDestination;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
}

/** Result of the List EventSubscriptions operation. */
export interface EventSubscriptionsListResult {
  readonly value?: readonly EventSubscription[];
}

/** Full endpoint URL of an event subscription. */
export interface EventSubscriptionFullUrl {
  readonly endpointUrl?: string;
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

/** Scope of a subscription-level operation. */
export interface SubscriptionScoped {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Scope of a resource-group-level operation. */
export interface ResourceGroupScoped extends SubscriptionScoped {
  readonly resourceGroupName: string;
}

/** Scope of a topic-level operation. */
export interface TopicScoped extends ResourceGroupScoped {
  readonly topicName: string;
}

/** Scope of an event subscription operation addressed by ARM scope. */
export interface EventSubscriptionScoped {
  readonly scope: string;
  readonly eventSubscriptionName: string;
  readonly apiVersion?: string;
}

/** Parameters for listing event subscriptions under a location. */
export interface RegionalScoped extends ResourceGroupScoped {
  readonly location: string;
}

/** Parameters for listing event subscriptions for a topic type. */
export interface TopicTypeScoped extends ResourceGroupScoped {
  readonly topicTypeName: string;
}

/** Parameters for listing event subscriptions by resource. */
export interface ResourceScoped extends ResourceGroupScoped {
  readonly providerNamespace: string;
  readonly resourceTypeName: string;
  readonly resourceName: string;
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
const DEFAULT_API_VERSION = "2017-06-15-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function scopePrefix(scope: string): string {
  const cleaned = scope.replace(/^\/+/, "").replace(/\/+$/, "");
  if (cleaned.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  const parts = cleaned.split("/").filter((part) => part.length > 0);
  if (parts.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  return `/${parts.map((part) => encodeURIComponent(part)).join("/")}`;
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
 * Typed client for the Azure EventGrid Management service.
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

  /** `GET /providers/Microsoft.EventGrid/operations` — list EventGrid RP operations. */
  async operationsList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<OperationsListResult> {
    return this.call(
      "GET",
      "/providers/Microsoft.EventGrid/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes` — list registered topic types. */
  async topicTypesList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<TopicTypesListResult> {
    return this.call(
      "GET",
      "/providers/Microsoft.EventGrid/topicTypes",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}` — get a topic type. */
  async topicTypesGet(
    params: { topicTypeName: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<TopicTypeInfo> {
    return this.call(
      "GET",
      `/providers/Microsoft.EventGrid/topicTypes/${segment(params.topicTypeName, "topicTypeName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes` — list event types of a topic type. */
  async topicTypesListEventTypes(
    params: { topicTypeName: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<EventTypesListResult> {
    return this.call(
      "GET",
      `/providers/Microsoft.EventGrid/topicTypes/${segment(params.topicTypeName, "topicTypeName")}/eventTypes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions`. */
  async eventSubscriptionsListGlobalBySubscription(
    params: SubscriptionScoped,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.call(
      "GET",
      `${this.sub(params.subscriptionId)}/providers/Microsoft.EventGrid/eventSubscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions`. */
  async eventSubscriptionsListRegionalBySubscription(
    params: SubscriptionScoped & { location: string },
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.call(
      "GET",
      `${this.sub(params.subscriptionId)}/providers/Microsoft.EventGrid/locations/${segment(
        params.location,
        "location"
      )}/eventSubscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`. */
  async eventSubscriptionsListRegionalBySubscriptionForTopicType(
    params: SubscriptionScoped & { location: string; topicTypeName: string },
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.call(
      "GET",
      `${this.sub(params.subscriptionId)}/providers/Microsoft.EventGrid/locations/${segment(
        params.location,
        "location"
      )}/topicTypes/${segment(params.topicTypeName, "topicTypeName")}/eventSubscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions`. */
  async eventSubscriptionsListGlobalBySubscriptionForTopicType(
    params: SubscriptionScoped & { topicTypeName: string },
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.call(
      "GET",
      `${this.sub(params.subscriptionId)}/providers/Microsoft.EventGrid/topicTypes/${segment(
        params.topicTypeName,
        "topicTypeName"
      )}/eventSubscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics`. */
  async topicsListBySubscription(
    params: SubscriptionScoped,
    options: RequestOptions = {}
  ): Promise<TopicsListResult> {
    return this.call(
      "GET",
      `${this.sub(params.subscriptionId)}/providers/Microsoft.EventGrid/topics`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions`. */
  async eventSubscriptionsListGlobalByResourceGroup(
    params: ResourceGroupScoped,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.call(
      "GET",
      `${this.rg(params)}/providers/Microsoft.EventGrid/eventSubscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions`. */
  async eventSubscriptionsListRegionalByResourceGroup(
    params: RegionalScoped,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.call(
      "GET",
      `${this.rg(params)}/providers/Microsoft.EventGrid/locations/${segment(
        params.location,
        "location"
      )}/eventSubscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`. */
  async eventSubscriptionsListRegionalByResourceGroupForTopicType(
    params: RegionalScoped & { topicTypeName: string },
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.call(
      "GET",
      `${this.rg(params)}/providers/Microsoft.EventGrid/locations/${segment(
        params.location,
        "location"
      )}/topicTypes/${segment(params.topicTypeName, "topicTypeName")}/eventSubscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions`. */
  async eventSubscriptionsListGlobalByResourceGroupForTopicType(
    params: TopicTypeScoped,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.call(
      "GET",
      `${this.rg(params)}/providers/Microsoft.EventGrid/topicTypes/${segment(
        params.topicTypeName,
        "topicTypeName"
      )}/eventSubscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics`. */
  async topicsListByResourceGroup(
    params: ResourceGroupScoped,
    options: RequestOptions = {}
  ): Promise<TopicsListResult> {
    return this.call(
      "GET",
      `${this.rg(params)}/providers/Microsoft.EventGrid/topics`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../topics/{topicName}` — delete an existing topic. */
  async topicsDelete(params: TopicScoped, options: RequestOptions = {}): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      this.topicPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../topics/{topicName}` — get properties of a topic. */
  async topicsGet(params: TopicScoped, options: RequestOptions = {}): Promise<Topic> {
    return this.call(
      "GET",
      this.topicPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../topics/{topicName}` — create or update a topic. */
  async topicsCreateOrUpdate(
    params: TopicScoped & { body: Topic },
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.call(
      "PUT",
      this.topicPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../topics/{topicName}/listKeys` — list the two topic publishing keys. */
  async topicsListSharedAccessKeys(
    params: TopicScoped,
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.call(
      "POST",
      `${this.topicPath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../topics/{topicName}/regenerateKey` — regenerate one topic shared access key. */
  async topicsRegenerateKey(
    params: TopicScoped & { body: TopicRegenerateKeyRequest },
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.call(
      "POST",
      `${this.topicPath(params)}/regenerateKey`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions`. */
  async eventSubscriptionsListByResource(
    params: ResourceScoped,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.call(
      "GET",
      `${this.resourcePath(params)}/providers/Microsoft.EventGrid/eventSubscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes`. */
  async topicsListEventTypes(
    params: ResourceScoped,
    options: RequestOptions = {}
  ): Promise<EventTypesListResult> {
    return this.call(
      "GET",
      `${this.resourcePath(params)}/providers/Microsoft.EventGrid/eventTypes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}`. */
  async eventSubscriptionsDelete(
    params: EventSubscriptionScoped,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      this.eventSubscriptionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}`. */
  async eventSubscriptionsGet(
    params: EventSubscriptionScoped,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.call(
      "GET",
      this.eventSubscriptionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}`. */
  async eventSubscriptionsUpdate(
    params: EventSubscriptionScoped & { body: EventSubscriptionUpdateParameters },
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.call(
      "PATCH",
      this.eventSubscriptionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}`. */
  async eventSubscriptionsCreate(
    params: EventSubscriptionScoped & { body: EventSubscription },
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.call(
      "PUT",
      this.eventSubscriptionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl`. */
  async eventSubscriptionsGetFullUrl(
    params: EventSubscriptionScoped,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionFullUrl> {
    return this.call(
      "POST",
      `${this.eventSubscriptionPath(params)}/getFullUrl`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private sub(subscriptionId: string): string {
    return `/subscriptions/${segment(subscriptionId, "subscriptionId")}`;
  }

  private rg(params: ResourceGroupScoped): string {
    return `${this.sub(params.subscriptionId)}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}`;
  }

  private topicPath(params: TopicScoped): string {
    return `${this.rg(params)}/providers/Microsoft.EventGrid/topics/${segment(params.topicName, "topicName")}`;
  }

  private resourcePath(params: ResourceScoped): string {
    return (
      `${this.rg(params)}/providers/${segment(params.providerNamespace, "providerNamespace")}` +
      `/${segment(params.resourceTypeName, "resourceTypeName")}` +
      `/${segment(params.resourceName, "resourceName")}`
    );
  }

  private eventSubscriptionPath(params: EventSubscriptionScoped): string {
    return (
      `${scopePrefix(params.scope)}/providers/Microsoft.EventGrid/eventSubscriptions` +
      `/${segment(params.eventSubscriptionName, "eventSubscriptionName")}`
    );
  }

  private async call<T>(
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
