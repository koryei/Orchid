/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid Management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2017-09-15-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller-supplied value passes through the hostile-input guards of
 * `./security` before it reaches a URL, a header or a request body.
 */
import {
  assertSafeBaseUrl,
  assertSafePathSegment,
  assertSafeStructure,
  redactSecrets,
  sanitizeAccessToken,
  sanitizeApiVersion,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const EVENT_GRID = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid`;
const TOPIC = `${EVENT_GRID}/topics/{topicName}`;
const RESOURCE_EVENT_GRID =
  `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}` +
  "/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid";
const SCOPE_SUBSCRIPTION = "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";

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
    path: `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/eventSubscriptions`,
    operationId: "EventSubscriptions_ListGlobalBySubscription",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions`,
    operationId: "EventSubscriptions_ListRegionalBySubscription",
  },
  {
    method: "GET",
    path:
      `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/locations/{location}` +
      "/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions`,
    operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/topics`,
    operationId: "Topics_ListBySubscription",
  },
  {
    method: "GET",
    path: `${EVENT_GRID}/eventSubscriptions`,
    operationId: "EventSubscriptions_ListGlobalByResourceGroup",
  },
  {
    method: "GET",
    path: `${EVENT_GRID}/locations/{location}/eventSubscriptions`,
    operationId: "EventSubscriptions_ListRegionalByResourceGroup",
  },
  {
    method: "GET",
    path: `${EVENT_GRID}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`,
    operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
  },
  {
    method: "GET",
    path: `${EVENT_GRID}/topicTypes/{topicTypeName}/eventSubscriptions`,
    operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
  },
  { method: "GET", path: `${EVENT_GRID}/topics`, operationId: "Topics_ListByResourceGroup" },
  { method: "DELETE", path: TOPIC, operationId: "Topics_Delete" },
  { method: "GET", path: TOPIC, operationId: "Topics_Get" },
  { method: "PATCH", path: TOPIC, operationId: "Topics_Update" },
  { method: "PUT", path: TOPIC, operationId: "Topics_CreateOrUpdate" },
  { method: "POST", path: `${TOPIC}/listKeys`, operationId: "Topics_ListSharedAccessKeys" },
  { method: "POST", path: `${TOPIC}/regenerateKey`, operationId: "Topics_RegenerateKey" },
  {
    method: "GET",
    path: `${RESOURCE_EVENT_GRID}/eventSubscriptions`,
    operationId: "EventSubscriptions_ListByResource",
  },
  { method: "GET", path: `${RESOURCE_EVENT_GRID}/eventTypes`, operationId: "Topics_ListEventTypes" },
  { method: "DELETE", path: SCOPE_SUBSCRIPTION, operationId: "EventSubscriptions_Delete" },
  { method: "GET", path: SCOPE_SUBSCRIPTION, operationId: "EventSubscriptions_Get" },
  { method: "PATCH", path: SCOPE_SUBSCRIPTION, operationId: "EventSubscriptions_Update" },
  { method: "PUT", path: SCOPE_SUBSCRIPTION, operationId: "EventSubscriptions_Create" },
  {
    method: "POST",
    path: `${SCOPE_SUBSCRIPTION}/getFullUrl`,
    operationId: "EventSubscriptions_GetFullUrl",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state shared by topics, topic types and event subscriptions. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Canceled" | "Failed";

/** Kind of region a topic type is published in. */
export type ResourceRegionType = "RegionalResource" | "GlobalResource";

/** Origin of a resource-provider operation. */
export type OperationOrigin = "User" | "System" | "UserAndSystem";

/** Type of an event subscription destination. */
export type EndpointType = "WebHook" | "EventHub";

/** Base of every Azure ARM resource returned by this API. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An Azure resource that carries a location and tags. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Display metadata of a resource-provider operation. */
export interface OperationInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation published by the Microsoft.EventGrid resource provider. */
export interface Operation {
  readonly display?: OperationInfo;
  readonly name?: string;
  readonly origin?: OperationOrigin;
  readonly properties?: Record<string, unknown>;
}

/** Result of listing resource-provider operations. */
export interface OperationsListResult {
  readonly value?: readonly Operation[];
}

/** Properties of a registered topic type. */
export interface TopicTypeProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly provider?: string;
  readonly provisioningState?: ProvisioningState;
  readonly resourceRegionType?: ResourceRegionType;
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
  readonly schemaUrl?: string;
}

/** An event type published by a topic or topic type. */
export interface EventType extends Resource {
  readonly properties?: EventTypeProperties;
}

/** Result of listing event types. */
export interface EventTypesListResult {
  readonly value?: readonly EventType[];
}

/** Properties of an Event Grid topic. */
export interface TopicProperties {
  readonly endpoint?: string;
  readonly provisioningState?: ProvisioningState;
}

/** An Event Grid topic. */
export interface Topic extends TrackedResource {
  readonly properties?: TopicProperties;
}

/** Result of listing topics. */
export interface TopicsListResult {
  readonly value?: readonly Topic[];
}

/** Mutable payload accepted by `Topics_Update`. */
export interface TopicUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Payload accepted by `Topics_RegenerateKey`. */
export interface TopicRegenerateKeyRequest {
  readonly keyName: string;
}

/** The two shared access keys of a topic. */
export interface TopicSharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** Filter applied to events delivered to an event subscription. */
export interface EventSubscriptionFilter {
  readonly includedEventTypes?: readonly string[];
  readonly isSubjectCaseSensitive?: boolean;
  readonly subjectBeginsWith?: string;
  readonly subjectEndsWith?: string;
}

/** Discriminated destination of an event subscription. */
export interface EventSubscriptionDestination {
  readonly endpointType: EndpointType;
  readonly properties?: Record<string, unknown>;
}

/** Properties of an event subscription. */
export interface EventSubscriptionProperties {
  readonly destination?: EventSubscriptionDestination;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly provisioningState?: ProvisioningState;
  readonly topic?: string;
}

/** An event subscription attached to a scope. */
export interface EventSubscription extends Resource {
  readonly properties?: EventSubscriptionProperties;
}

/** Result of listing event subscriptions. */
export interface EventSubscriptionsListResult {
  readonly value?: readonly EventSubscription[];
}

/** Mutable payload accepted by `EventSubscriptions_Update`. */
export interface EventSubscriptionUpdateParameters {
  readonly destination?: EventSubscriptionDestination;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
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
  signal?: AbortSignal;
}

/** Common `api-version` override accepted by every operation. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters for operations scoped to an Azure subscription. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Parameters for operations scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for operations scoped to a topic. */
export interface TopicParams extends ResourceGroupParams {
  topicName: string;
}

/** Parameters for operations addressed by a topic type name. */
export interface TopicTypeParams extends ApiVersionParams {
  topicTypeName: string;
}

/** Parameters for operations addressed by an Azure region. */
export interface LocationParams extends ApiVersionParams {
  location: string;
}

/** Parameters for operations addressed by a resource-provider resource. */
export interface ResourceParams extends ResourceGroupParams {
  providerNamespace: string;
  resourceTypeName: string;
  resourceName: string;
}

/** Parameters for event-subscription operations addressed by an arbitrary scope. */
export interface ScopeParams extends ApiVersionParams {
  scope: string;
  eventSubscriptionName: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-09-15-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RAW_PATH_PARAMS = new Set<string>(["scope"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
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

/** Fill `{name}` placeholders, rejecting traversal and oversize values. */
function fillPath(template: string, params: object): string {
  const values = new Map<string, unknown>(Object.entries(params));
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const raw = values.get(key);
    if (raw === undefined || raw === null || raw === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const text = String(raw);
    assertSafePathSegment(text, `path parameter "${key}"`);
    if (RAW_PATH_PARAMS.has(key)) {
      return text
        .split("/")
        .filter((segment) => segment.length > 0)
        .map((segment) => encodeURIComponent(segment))
        .join("/");
    }
    return encodeURIComponent(text);
  });
}

/**
 * Typed client for the Azure Event Grid Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const topics = await client.topicsListBySubscription({ subscriptionId: sub });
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

  /**
   * Build a same-origin URL for a known endpoint path.
   * Rejects private/loopback hosts, protocol downgrades, embedded credentials
   * and any request that would escape the configured origin.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = assertSafeBaseUrl(base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("\\") || relative.includes("\u0000")) {
      throw new Error("Path contains forbidden characters");
    }
    const url = new URL(`${origin.origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      if (key === "api-version") {
        sanitizeApiVersion(text);
      } else if (/[\r\n]/.test(text)) {
        throw new Error("Invalid CRLF sequence in query parameter");
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** `GET /providers/Microsoft.EventGrid/operations` — list the Event Grid RP operations. */
  async operationsList(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<OperationsListResult> {
    return this.request<OperationsListResult>(
      "GET",
      "/providers/Microsoft.EventGrid/operations",
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes` — list all registered topic types. */
  async topicTypesList(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<TopicTypesListResult> {
    return this.request<TopicTypesListResult>(
      "GET",
      "/providers/Microsoft.EventGrid/topicTypes",
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}` — get one topic type. */
  async topicTypesGet(
    params: TopicTypeParams,
    options: RequestOptions = {}
  ): Promise<TopicTypeInfo> {
    return this.request<TopicTypeInfo>(
      "GET",
      fillPath("/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}", params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes` — list event types of a topic type. */
  async topicTypesListEventTypes(
    params: TopicTypeParams,
    options: RequestOptions = {}
  ): Promise<EventTypesListResult> {
    return this.request<EventTypesListResult>(
      "GET",
      fillPath("/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes", params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions` */
  async eventSubscriptionsListGlobalBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request<EventSubscriptionsListResult>(
      "GET",
      fillPath(`${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/eventSubscriptions`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  async eventSubscriptionsListRegionalBySubscription(
    params: SubscriptionParams & LocationParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request<EventSubscriptionsListResult>(
      "GET",
      fillPath(`${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` under a subscription. */
  async eventSubscriptionsListRegionalBySubscriptionForTopicType(
    params: SubscriptionParams & LocationParams & TopicTypeParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request<EventSubscriptionsListResult>(
      "GET",
      fillPath(
        `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/locations/{location}` +
          "/topicTypes/{topicTypeName}/eventSubscriptions",
        params
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  async eventSubscriptionsListGlobalBySubscriptionForTopicType(
    params: SubscriptionParams & TopicTypeParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request<EventSubscriptionsListResult>(
      "GET",
      fillPath(`${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics` */
  async topicsListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<TopicsListResult> {
    return this.request<TopicsListResult>(
      "GET",
      fillPath(`${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/topics`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  async eventSubscriptionsListGlobalByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request<EventSubscriptionsListResult>(
      "GET",
      fillPath(`${EVENT_GRID}/eventSubscriptions`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  async eventSubscriptionsListRegionalByResourceGroup(
    params: ResourceGroupParams & LocationParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request<EventSubscriptionsListResult>(
      "GET",
      fillPath(`${EVENT_GRID}/locations/{location}/eventSubscriptions`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` under a resource group. */
  async eventSubscriptionsListRegionalByResourceGroupForTopicType(
    params: ResourceGroupParams & LocationParams & TopicTypeParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request<EventSubscriptionsListResult>(
      "GET",
      fillPath(`${EVENT_GRID}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  async eventSubscriptionsListGlobalByResourceGroupForTopicType(
    params: ResourceGroupParams & TopicTypeParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request<EventSubscriptionsListResult>(
      "GET",
      fillPath(`${EVENT_GRID}/topicTypes/{topicTypeName}/eventSubscriptions`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics` */
  async topicsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<TopicsListResult> {
    return this.request<TopicsListResult>(
      "GET",
      fillPath(`${EVENT_GRID}/topics`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../topics/{topicName}` — delete an existing topic. */
  async topicsDelete(params: TopicParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      fillPath(TOPIC, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../topics/{topicName}` — get the properties of a topic. */
  async topicsGet(params: TopicParams, options: RequestOptions = {}): Promise<Topic> {
    return this.request<Topic>(
      "GET",
      fillPath(TOPIC, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH .../topics/{topicName}` — asynchronously update a topic. */
  async topicsUpdate(
    params: TopicParams & { body: TopicUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request<Topic>(
      "PATCH",
      fillPath(TOPIC, params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `PUT .../topics/{topicName}` — asynchronously create a topic. */
  async topicsCreateOrUpdate(
    params: TopicParams & { body: Topic },
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request<Topic>(
      "PUT",
      fillPath(TOPIC, params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `POST .../topics/{topicName}/listKeys` — list the two publish keys of a topic. */
  async topicsListSharedAccessKeys(
    params: TopicParams,
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.request<TopicSharedAccessKeys>(
      "POST",
      fillPath(`${TOPIC}/listKeys`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../topics/{topicName}/regenerateKey` — regenerate one shared access key. */
  async topicsRegenerateKey(
    params: TopicParams & { body: TopicRegenerateKeyRequest },
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.request<TopicSharedAccessKeys>(
      "POST",
      fillPath(`${TOPIC}/regenerateKey`, params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  async eventSubscriptionsListByResource(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request<EventSubscriptionsListResult>(
      "GET",
      fillPath(`${RESOURCE_EVENT_GRID}/eventSubscriptions`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes` */
  async topicsListEventTypes(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<EventTypesListResult> {
    return this.request<EventTypesListResult>(
      "GET",
      fillPath(`${RESOURCE_EVENT_GRID}/eventTypes`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  async eventSubscriptionsDelete(params: ScopeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      fillPath(SCOPE_SUBSCRIPTION, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  async eventSubscriptionsGet(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request<EventSubscription>(
      "GET",
      fillPath(SCOPE_SUBSCRIPTION, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  async eventSubscriptionsUpdate(
    params: ScopeParams & { body: EventSubscriptionUpdateParameters },
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request<EventSubscription>(
      "PATCH",
      fillPath(SCOPE_SUBSCRIPTION, params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  async eventSubscriptionsCreate(
    params: ScopeParams & { body: EventSubscription },
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request<EventSubscription>(
      "PUT",
      fillPath(SCOPE_SUBSCRIPTION, params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl` */
  async eventSubscriptionsGetFullUrl(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionFullUrl> {
    return this.request<EventSubscriptionFullUrl>(
      "POST",
      fillPath(`${SCOPE_SUBSCRIPTION}/getFullUrl`, params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  private versionQuery(params: ApiVersionParams): Record<string, QueryValue> {
    const version = params.apiVersion ?? this.apiVersion;
    sanitizeApiVersion(version);
    return { "api-version": version };
  }

  /**
   * Run one fetch attempt that honours the attempt signal even when the
   * injected fetch implementation ignores it: the abort is raced against the
   * response so a hung transport cannot outlive the timeout.
   */
  private async fetchOnce(url: URL, init: RequestInit, signal: AbortSignal): Promise<Response> {
    if (signal.aborted) {
      throw abortError();
    }
    return new Promise<Response>((resolve, reject) => {
      const onAbort = (): void => {
        reject(abortError());
      };
      signal.addEventListener("abort", onAbort, { once: true });
      this.fetchFn(url, init).then(
        (response) => {
          signal.removeEventListener("abort", onAbort);
          resolve(response);
        },
        (error: unknown) => {
          signal.removeEventListener("abort", onAbort);
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      );
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeStructure(body);
      payload = JSON.stringify(body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      if (options.signal?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value, `header "${key}"`));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeAccessToken(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchOnce(url, init, controller.signal);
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
        if (options.signal?.aborted === true) {
          throw error;
        }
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
