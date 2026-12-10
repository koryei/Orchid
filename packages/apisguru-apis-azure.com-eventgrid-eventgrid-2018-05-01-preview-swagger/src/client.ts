/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2018-05-01-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VERSION = "2018-05-01-preview";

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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription credential forwarded to `api-version` style calls. */
  apiVersion?: string;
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

/** Common Azure resource envelope fields. */
export interface ResourceBase {
  id?: string;
  name?: string;
  type?: string;
}

/** Azure tracked resource envelope. */
export interface TrackedResource extends ResourceBase {
  location: string;
  tags?: Record<string, string>;
}

/** Generic `{ value: T[] }` list envelope used across the API. */
export interface ListResult<T> {
  value?: T[];
}

/** Information about an operation exposed by the resource provider. */
export interface OperationInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** One operation returned by `GET /providers/Microsoft.EventGrid/operations`. */
export interface Operation {
  name?: string;
  display?: OperationInfo;
  origin?: string;
  properties?: Record<string, unknown>;
}

/** Properties of a topic type. */
export interface TopicTypeProperties {
  description?: string;
  displayName?: string;
  provider?: string;
  provisioningState?: string;
  resourceRegionType?: string;
  supportedLocations?: string[];
}

/** Topic type metadata. */
export interface TopicTypeInfo extends ResourceBase {
  properties?: TopicTypeProperties;
}

/** Properties of an event type. */
export interface EventTypeProperties {
  description?: string;
  displayName?: string;
  schemaUrl?: string;
}

/** Event type for a subject under a topic. */
export interface EventType extends ResourceBase {
  properties?: EventTypeProperties;
}

/** Custom input schema mapping definition. */
export interface InputSchemaMapping {
  inputSchemaMappingType?: string;
}

/** Properties of an Event Grid topic. */
export interface TopicProperties {
  endpoint?: string;
  inputSchema?: string;
  inputSchemaMapping?: InputSchemaMapping;
  provisioningState?: string;
}

/** Event Grid topic resource. */
export interface Topic extends TrackedResource {
  properties?: TopicProperties;
}

/** Topic update payload (`PATCH`). */
export interface TopicUpdateParameters {
  tags?: Record<string, string>;
}

/** Shared access keys of a topic. */
export interface TopicSharedAccessKeys {
  key1?: string;
  key2?: string;
}

/** Request body for regenerating a topic key. */
export interface TopicRegenerateKeyRequest {
  keyName: string;
}

/** Destination of an event subscription. */
export interface EventSubscriptionDestination {
  endpointType?: string;
  properties?: Record<string, string>;
}

/** Dead-letter destination of an event subscription. */
export interface DeadLetterDestination {
  endpointType?: string;
  properties?: Record<string, string>;
}

/** Filter applied to an event subscription. */
export interface EventSubscriptionFilter {
  includedEventTypes?: string[];
  isSubjectCaseSensitive?: boolean;
  subjectBeginsWith?: string;
  subjectEndsWith?: string;
}

/** Retry policy of an event subscription. */
export interface RetryPolicy {
  maxDeliveryAttempts?: number;
  eventTimeToLiveInMinutes?: number;
}

/** Properties of an event subscription. */
export interface EventSubscriptionProperties {
  deadLetterDestination?: DeadLetterDestination;
  destination?: EventSubscriptionDestination;
  eventDeliverySchema?: string;
  filter?: EventSubscriptionFilter;
  labels?: string[];
  provisioningState?: string;
  retryPolicy?: RetryPolicy;
  topic?: string;
}

/** Event subscription resource. */
export interface EventSubscription extends ResourceBase {
  properties?: EventSubscriptionProperties;
}

/** Event subscription update payload (`PATCH`). */
export interface EventSubscriptionUpdateParameters {
  deadLetterDestination?: DeadLetterDestination;
  destination?: EventSubscriptionDestination;
  eventDeliverySchema?: string;
  filter?: EventSubscriptionFilter;
  labels?: string[];
  retryPolicy?: RetryPolicy;
}

/** Full endpoint URL of an event subscription. */
export interface EventSubscriptionFullUrl {
  endpointUrl?: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RAW_PATH_PARAMS = new Set<string>(["scope"]);

function encodeSegment(value: string, keepSlashes: boolean): string {
  const encoded = encodeURIComponent(value);
  return keepSlashes ? encoded.replace(/%2F/gi, "/") : encoded;
}

function buildPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(value, RAW_PATH_PARAMS.has(name));
  });
}

function requireValue(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing or empty path parameter: ${name}`);
  }
  return value;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
 * Typed client for the Azure Event Grid management API.
 *
 * @example
 * const client = new OrchidClient({ headers: { authorization: `Bearer ${token}` } });
 * const topics = await client.topicsListBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? VERSION;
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
  async operationsList(options: RequestOptions = {}): Promise<ListResult<Operation>> {
    return this.request("GET", "/providers/Microsoft.EventGrid/operations", {}, undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes` */
  async topicTypesList(options: RequestOptions = {}): Promise<ListResult<TopicTypeInfo>> {
    return this.request("GET", "/providers/Microsoft.EventGrid/topicTypes", {}, undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}` */
  async topicTypesGet(topicTypeName: string, options: RequestOptions = {}): Promise<TopicTypeInfo> {
    const path = buildPath("/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}", {
      topicTypeName: requireValue(topicTypeName, "topicTypeName"),
    });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes` */
  async topicTypesListEventTypes(
    topicTypeName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventType>> {
    const path = buildPath("/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes", {
      topicTypeName: requireValue(topicTypeName, "topicTypeName"),
    });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions` */
  async eventSubscriptionsListGlobalBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions", {
      subscriptionId: requireValue(subscriptionId, "subscriptionId"),
    });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  async eventSubscriptionsListRegionalBySubscription(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
      { subscriptionId: requireValue(subscriptionId, "subscriptionId"), location: requireValue(location, "location") }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  async eventSubscriptionsListRegionalBySubscriptionForTopicType(
    subscriptionId: string,
    location: string,
    topicTypeName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        location: requireValue(location, "location"),
        topicTypeName: requireValue(topicTypeName, "topicTypeName"),
      }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  async eventSubscriptionsListGlobalBySubscriptionForTopicType(
    subscriptionId: string,
    topicTypeName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        topicTypeName: requireValue(topicTypeName, "topicTypeName"),
      }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics` */
  async topicsListBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ListResult<Topic>> {
    const path = buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics", {
      subscriptionId: requireValue(subscriptionId, "subscriptionId"),
    });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  async eventSubscriptionsListGlobalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        resourceGroupName: requireValue(resourceGroupName, "resourceGroupName"),
      }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  async eventSubscriptionsListRegionalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        resourceGroupName: requireValue(resourceGroupName, "resourceGroupName"),
        location: requireValue(location, "location"),
      }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  async eventSubscriptionsListRegionalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    topicTypeName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        resourceGroupName: requireValue(resourceGroupName, "resourceGroupName"),
        location: requireValue(location, "location"),
        topicTypeName: requireValue(topicTypeName, "topicTypeName"),
      }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  async eventSubscriptionsListGlobalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    topicTypeName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        resourceGroupName: requireValue(resourceGroupName, "resourceGroupName"),
        topicTypeName: requireValue(topicTypeName, "topicTypeName"),
      }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics` */
  async topicsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<Topic>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        resourceGroupName: requireValue(resourceGroupName, "resourceGroupName"),
      }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` */
  async topicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.topicPath(subscriptionId, resourceGroupName, topicName);
    await this.request("DELETE", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` */
  async topicsGet(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options: RequestOptions = {}
  ): Promise<Topic> {
    const path = this.topicPath(subscriptionId, resourceGroupName, topicName);
    return this.request("GET", path, {}, undefined, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` */
  async topicsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Topic> {
    const path = this.topicPath(subscriptionId, resourceGroupName, topicName);
    return this.request("PATCH", path, {}, body, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` */
  async topicsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: Topic,
    options: RequestOptions = {}
  ): Promise<Topic> {
    const path = this.topicPath(subscriptionId, resourceGroupName, topicName);
    return this.request("PUT", path, {}, body, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys` */
  async topicsListSharedAccessKeys(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    const path = `${this.topicPath(subscriptionId, resourceGroupName, topicName)}/listKeys`;
    return this.request("POST", path, {}, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey` */
  async topicsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicRegenerateKeyRequest,
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    const path = `${this.topicPath(subscriptionId, resourceGroupName, topicName)}/regenerateKey`;
    return this.request("POST", path, {}, body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  async eventSubscriptionsListByResource(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        resourceGroupName: requireValue(resourceGroupName, "resourceGroupName"),
        providerNamespace: requireValue(providerNamespace, "providerNamespace"),
        resourceTypeName: requireValue(resourceTypeName, "resourceTypeName"),
        resourceName: requireValue(resourceName, "resourceName"),
      }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes` */
  async topicsListEventTypes(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventType>> {
    const path = buildPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        resourceGroupName: requireValue(resourceGroupName, "resourceGroupName"),
        providerNamespace: requireValue(providerNamespace, "providerNamespace"),
        resourceTypeName: requireValue(resourceTypeName, "resourceTypeName"),
        resourceName: requireValue(resourceName, "resourceName"),
      }
    );
    return this.request("GET", path, {}, undefined, options);
  }

  /** `DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  async eventSubscriptionsDelete(
    scope: string,
    eventSubscriptionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.subscriptionPath(scope, eventSubscriptionName);
    await this.request("DELETE", path, {}, undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  async eventSubscriptionsGet(
    scope: string,
    eventSubscriptionName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    const path = this.subscriptionPath(scope, eventSubscriptionName);
    return this.request("GET", path, {}, undefined, options);
  }

  /** `PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  async eventSubscriptionsUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscriptionUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    const path = this.subscriptionPath(scope, eventSubscriptionName);
    return this.request("PATCH", path, {}, body, options);
  }

  /** `PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  async eventSubscriptionsCreateOrUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscription,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    const path = this.subscriptionPath(scope, eventSubscriptionName);
    return this.request("PUT", path, {}, body, options);
  }

  /** `POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl` */
  async eventSubscriptionsGetFullUrl(
    scope: string,
    eventSubscriptionName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionFullUrl> {
    const path = `${this.subscriptionPath(scope, eventSubscriptionName)}/getFullUrl`;
    return this.request("POST", path, {}, undefined, options);
  }

  private topicPath(subscriptionId: string, resourceGroupName: string, topicName: string): string {
    return buildPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      {
        subscriptionId: requireValue(subscriptionId, "subscriptionId"),
        resourceGroupName: requireValue(resourceGroupName, "resourceGroupName"),
        topicName: requireValue(topicName, "topicName"),
      }
    );
  }

  private subscriptionPath(scope: string, eventSubscriptionName: string): string {
    return buildPath("/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}", {
      scope: requireValue(scope, "scope"),
      eventSubscriptionName: requireValue(eventSubscriptionName, "eventSubscriptionName"),
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
