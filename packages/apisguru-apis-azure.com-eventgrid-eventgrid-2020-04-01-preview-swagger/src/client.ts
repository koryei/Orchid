/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger`).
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

/** The API version served by this SDK when none is configured. */
export const DEFAULT_API_VERSION = "2020-04-01-preview";

/** The management endpoint of the OpenAPI document's first server. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** A resource identifier as returned by Azure Resource Manager. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A resource that is tracked by a region and a tag set. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Provisioning states shared by Event Grid resources. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Canceled" | "Failed";

/** Input schema accepted when publishing events. */
export type InputSchema = "EventGridSchema" | "CustomEventSchema" | "CloudEventSchemaV1_0";

/** Event delivery schema of an event subscription. */
export type EventDeliverySchema = "EventGridSchema" | "CustomInputSchema" | "CloudEventSchemaV1_0";

/** An inbound IP filtering rule. */
export interface InboundIpRule {
  readonly action?: "Allow";
  readonly ipMask?: string;
}

/** Properties shared by domains and topics. */
export interface EventGridResourceProperties {
  readonly allowTrafficFromAllIPs?: boolean;
  readonly endpoint?: string;
  readonly inboundIpRules?: readonly InboundIpRule[];
  readonly inputSchema?: InputSchema;
  readonly inputSchemaMapping?: Record<string, unknown>;
  readonly metricResourceId?: string;
  readonly provisioningState?: ProvisioningState;
}

/** An Event Grid domain. */
export interface Domain extends TrackedResource {
  readonly properties?: EventGridResourceProperties;
}

/** Body of `Domains_Update`. */
export interface DomainUpdateParameters {
  readonly allowTrafficFromAllIPs?: boolean;
  readonly inboundIpRules?: readonly InboundIpRule[];
  readonly tags?: Record<string, string>;
}

/** Body of `Domains_RegenerateKey`. */
export interface DomainRegenerateKeyRequest {
  readonly keyName: string;
}

/** Shared access keys of a domain. */
export interface DomainSharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** A topic inside a domain. */
export interface DomainTopic extends Resource {
  readonly properties?: {
    readonly provisioningState?: ProvisioningState;
  };
}

/** An Event Grid topic. */
export interface Topic extends TrackedResource {
  readonly properties?: EventGridResourceProperties;
}

/** Body of `Topics_Update`. */
export interface TopicUpdateParameters {
  readonly allowTrafficFromAllIPs?: boolean;
  readonly inboundIpRules?: readonly InboundIpRule[];
  readonly tags?: Record<string, string>;
}

/** Body of `Topics_RegenerateKey`. */
export interface TopicRegenerateKeyRequest {
  readonly keyName: string;
}

/** Shared access keys of a topic. */
export interface TopicSharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** A registered topic type. */
export interface TopicTypeInfo extends Resource {
  readonly properties?: {
    readonly description?: string;
    readonly displayName?: string;
    readonly provider?: string;
    readonly provisioningState?: ProvisioningState;
    readonly resourceRegionType?: "RegionalResource" | "GlobalResource";
    readonly sourceResourceFormat?: string;
    readonly supportedLocations?: readonly string[];
  };
}

/** An event type published by a topic type. */
export interface EventType extends Resource {
  readonly properties?: {
    readonly description?: string;
    readonly displayName?: string;
    readonly isInDefaultSet?: boolean;
    readonly schemaUrl?: string;
  };
}

/** Destination of an event subscription. */
export interface EventSubscriptionDestination {
  readonly endpointType?:
    | "WebHook"
    | "EventHub"
    | "StorageQueue"
    | "HybridConnection"
    | "ServiceBusQueue"
    | "ServiceBusTopic"
    | "AzureFunction";
  readonly properties?: Record<string, unknown>;
}

/** Dead letter destination of an event subscription. */
export interface DeadLetterDestination {
  readonly endpointType?: "StorageBlob";
  readonly properties?: Record<string, unknown>;
}

/** Filter applied to an event subscription. */
export interface EventSubscriptionFilter {
  readonly advancedFilters?: readonly Record<string, unknown>[];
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

/** An Event Grid event subscription. */
export interface EventSubscription extends Resource {
  readonly properties?: {
    readonly deadLetterDestination?: DeadLetterDestination;
    readonly destination?: EventSubscriptionDestination;
    readonly eventDeliverySchema?: EventDeliverySchema;
    readonly expirationTimeUtc?: string;
    readonly filter?: EventSubscriptionFilter;
    readonly labels?: readonly string[];
    readonly provisioningState?: ProvisioningState | "AwaitingManualAction";
    readonly retryPolicy?: RetryPolicy;
    readonly topic?: string;
  };
}

/** Body of `EventSubscriptions_Update`. */
export interface EventSubscriptionUpdateParameters {
  readonly deadLetterDestination?: DeadLetterDestination;
  readonly destination?: EventSubscriptionDestination;
  readonly eventDeliverySchema?: EventDeliverySchema;
  readonly expirationTimeUtc?: string;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly retryPolicy?: RetryPolicy;
}

/** Full endpoint URL of an event subscription. */
export interface EventSubscriptionFullUrl {
  readonly endpointUrl?: string;
}

/** One operation supported by the resource provider. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** A paginated collection returned by a list operation. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Query parameters shared by the list operations. */
export interface ListParams {
  readonly filter?: string;
  readonly top?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2020-04-01-preview`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Async provider of an `Authorization` header value. */
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SCOPE_PARAM = "scope";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw) || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeScopeParam(value: string | number | boolean): string {
  const raw = String(value).replace(/^\/+/, "").replace(/\/+$/, "");
  if (raw.length === 0) {
    throw new Error("Empty scope parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || /[?#\r\n]/.test(raw)) {
    throw new Error(`Unsafe scope parameter: ${raw}`);
  }
  return raw;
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

function pageQuery(params: ListParams | undefined, apiVersion: string): Record<string, QueryValue> {
  return {
    "api-version": apiVersion,
    $filter: params?.filter,
    $top: params?.top,
  };
}

function apiQuery(apiVersion: string): Record<string, QueryValue> {
  return { "api-version": apiVersion };
}

/**
 * Typed client for the Azure Event Grid management API.
 *
 * @example
 * const client = new OrchidClient({ getAuthHeader: () => `Bearer ${accessToken}` });
 * const topics = await client.topicsListByResourceGroup("sub-id", "example-rg");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.getAuthHeader = options.getAuthHeader;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return key === SCOPE_PARAM ? sanitizeScopeParam(value) : sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.EventGrid/operations` — list provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<ListResult<Operation>> {
    return this.request<ListResult<Operation>>("GET", "/providers/Microsoft.EventGrid/operations", {}, apiQuery(this.apiVersion), undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes` — list registered topic types. */
  async topicTypesList(options: RequestOptions = {}): Promise<ListResult<TopicTypeInfo>> {
    return this.request<ListResult<TopicTypeInfo>>("GET", "/providers/Microsoft.EventGrid/topicTypes", {}, apiQuery(this.apiVersion), undefined, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}` — get one topic type. */
  async topicTypesGet(topicTypeName: string, options: RequestOptions = {}): Promise<TopicTypeInfo> {
    return this.request<TopicTypeInfo>(
      "GET",
      "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}",
      { topicTypeName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes` — list event types of a topic type. */
  async topicTypesListEventTypes(topicTypeName: string, options: RequestOptions = {}): Promise<ListResult<EventType>> {
    return this.request<ListResult<EventType>>(
      "GET",
      "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
      { topicTypeName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains` — list domains in a subscription. */
  async domainsListBySubscription(
    subscriptionId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Domain>> {
    return this.request<ListResult<Domain>>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains",
      { subscriptionId },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions` — global subscriptions of a subscription. */
  async eventSubscriptionsListGlobalBySubscription(
    subscriptionId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
      { subscriptionId },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` — regional subscriptions of a subscription. */
  async eventSubscriptionsListRegionalBySubscription(
    subscriptionId: string,
    location: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
      { subscriptionId, location },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` — regional subscriptions for a topic type. */
  async eventSubscriptionsListRegionalBySubscriptionForTopicType(
    subscriptionId: string,
    location: string,
    topicTypeName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
      { subscriptionId, location, topicTypeName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` — global subscriptions for a topic type. */
  async eventSubscriptionsListGlobalBySubscriptionForTopicType(
    subscriptionId: string,
    topicTypeName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
      { subscriptionId, topicTypeName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics` — list topics in a subscription. */
  async topicsListBySubscription(
    subscriptionId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Topic>> {
    return this.request<ListResult<Topic>>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics",
      { subscriptionId },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains` — list domains in a resource group. */
  async domainsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Domain>> {
    return this.request<ListResult<Domain>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains",
      { subscriptionId, resourceGroupName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}` — delete a domain. */
  async domainsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
      { subscriptionId, resourceGroupName, domainName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}` — get a domain. */
  async domainsGet(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options: RequestOptions = {}
  ): Promise<Domain> {
    return this.request<Domain>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
      { subscriptionId, resourceGroupName, domainName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}` — update a domain. */
  async domainsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: DomainUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Domain> {
    return this.request<Domain>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
      { subscriptionId, resourceGroupName, domainName },
      apiQuery(this.apiVersion),
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}` — create or update a domain. */
  async domainsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: Domain,
    options: RequestOptions = {}
  ): Promise<Domain> {
    return this.request<Domain>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
      { subscriptionId, resourceGroupName, domainName },
      apiQuery(this.apiVersion),
      body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/listKeys` — list domain keys. */
  async domainsListSharedAccessKeys(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options: RequestOptions = {}
  ): Promise<DomainSharedAccessKeys> {
    return this.request<DomainSharedAccessKeys>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/listKeys",
      { subscriptionId, resourceGroupName, domainName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/regenerateKey` — regenerate a domain key. */
  async domainsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: DomainRegenerateKeyRequest,
    options: RequestOptions = {}
  ): Promise<DomainSharedAccessKeys> {
    return this.request<DomainSharedAccessKeys>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/regenerateKey",
      { subscriptionId, resourceGroupName, domainName },
      apiQuery(this.apiVersion),
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics` — list topics of a domain. */
  async domainTopicsListByDomain(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<DomainTopic>> {
    return this.request<ListResult<DomainTopic>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics",
      { subscriptionId, resourceGroupName, domainName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}` — delete a domain topic. */
  async domainTopicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    domainTopicName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
      { subscriptionId, resourceGroupName, domainName, domainTopicName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}` — get a domain topic. */
  async domainTopicsGet(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    domainTopicName: string,
    options: RequestOptions = {}
  ): Promise<DomainTopic> {
    return this.request<DomainTopic>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
      { subscriptionId, resourceGroupName, domainName, domainTopicName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}` — create or update a domain topic. */
  async domainTopicsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    domainTopicName: string,
    options: RequestOptions = {}
  ): Promise<DomainTopic> {
    return this.request<DomainTopic>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
      { subscriptionId, resourceGroupName, domainName, domainTopicName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions` — subscriptions of a domain topic. */
  async eventSubscriptionsListByDomainTopic(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    topicName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions",
      { subscriptionId, resourceGroupName, domainName, topicName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions` — global subscriptions of a resource group. */
  async eventSubscriptionsListGlobalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
      { subscriptionId, resourceGroupName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` — regional subscriptions of a resource group. */
  async eventSubscriptionsListRegionalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
      { subscriptionId, resourceGroupName, location },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` — regional subscriptions for a topic type. */
  async eventSubscriptionsListRegionalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    topicTypeName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
      { subscriptionId, resourceGroupName, location, topicTypeName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` — global subscriptions for a topic type. */
  async eventSubscriptionsListGlobalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    topicTypeName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
      { subscriptionId, resourceGroupName, topicTypeName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics` — list topics in a resource group. */
  async topicsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Topic>> {
    return this.request<ListResult<Topic>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
      { subscriptionId, resourceGroupName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` — delete a topic. */
  async topicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId, resourceGroupName, topicName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` — get a topic. */
  async topicsGet(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request<Topic>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId, resourceGroupName, topicName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` — update a topic. */
  async topicsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request<Topic>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId, resourceGroupName, topicName },
      apiQuery(this.apiVersion),
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` — create or update a topic. */
  async topicsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: Topic,
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request<Topic>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId, resourceGroupName, topicName },
      apiQuery(this.apiVersion),
      body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys` — list topic keys. */
  async topicsListSharedAccessKeys(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.request<TopicSharedAccessKeys>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys",
      { subscriptionId, resourceGroupName, topicName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey` — regenerate a topic key. */
  async topicsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicRegenerateKeyRequest,
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.request<TopicSharedAccessKeys>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey",
      { subscriptionId, resourceGroupName, topicName },
      apiQuery(this.apiVersion),
      body,
      options
    );
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions` — subscriptions of a resource. */
  async eventSubscriptionsListByResource(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request<ListResult<EventSubscription>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
      { subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName },
      pageQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes` — event types of a topic. */
  async topicsListEventTypes(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<EventType>> {
    return this.request<ListResult<EventType>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
      { subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` — delete an event subscription. */
  async eventSubscriptionsDelete(scope: string, eventSubscriptionName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      { scope, eventSubscriptionName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` — get an event subscription. */
  async eventSubscriptionsGet(
    scope: string,
    eventSubscriptionName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request<EventSubscription>(
      "GET",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      { scope, eventSubscriptionName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` — update an event subscription. */
  async eventSubscriptionsUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscriptionUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request<EventSubscription>(
      "PATCH",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      { scope, eventSubscriptionName },
      apiQuery(this.apiVersion),
      body,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` — create or update an event subscription. */
  async eventSubscriptionsCreateOrUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscription,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request<EventSubscription>(
      "PUT",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      { scope, eventSubscriptionName },
      apiQuery(this.apiVersion),
      body,
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl` — get the full endpoint URL. */
  async eventSubscriptionsGetFullUrl(
    scope: string,
    eventSubscriptionName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionFullUrl> {
    return this.request<EventSubscriptionFullUrl>(
      "POST",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
      { scope, eventSubscriptionName },
      apiQuery(this.apiVersion),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const callerSignal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (callerSignal?.aborted) {
        throw new Error(`Request aborted: ${method} ${pathTemplate}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      let delayMs = 0;
      let hasDelay = false;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.getAuthHeader) {
          const auth = await this.getAuthHeader();
          if (auth) {
            headers.set("Authorization", sanitizeHeaderValue(auth));
          }
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          delayMs = this.retryDelay(response, attempt);
          hasDelay = true;
          lastError = new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
        } else {
          throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw new Error(`Request aborted: ${method} ${pathTemplate}`);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          delayMs = this.baseDelayMs * (attempt + 1);
          hasDelay = true;
        } else {
          throw error;
        }
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
      if (hasDelay) {
        await sleep(delayMs);
      }
    }

    if (lastError instanceof ApiError) {
      throw lastError;
    }
    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
