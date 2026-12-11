/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value is validated before it reaches a URL, a header or the
 * wire: path/scope parameters are traversal-checked, header names and values
 * are injection-checked, request bodies are depth/node bounded and scanned for
 * prototype-pollution keys, and error text is secret-redacted.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * A route tuple: `[method, path template, operationId, kind]`.
 *
 * `kind` selects the call shape of the generated method:
 * `0` = path params + options, `1` = path params + list params + options,
 * `2` = path params + JSON body + options.
 */
export type Route = readonly [method: string, path: string, operationId: string, kind: 0 | 1 | 2];

/**
 * The single source of truth for every operation of the OpenAPI document.
 *
 * Each operation is stored exactly once as a compact tuple: the public
 * `SDK_ENDPOINTS` manifest and the typed client methods are both derived from
 * this table, so no path template is ever duplicated in the source.
 */
const R = {
  operationsList: ["GET", "/providers/Microsoft.EventGrid/operations", "Operations_List", 0],
  topicTypesList: ["GET", "/providers/Microsoft.EventGrid/topicTypes", "TopicTypes_List", 0],
  topicTypesGet: ["GET", "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}", "TopicTypes_Get", 0],
  topicTypesListEventTypes: [
    "GET",
    "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
    "TopicTypes_ListEventTypes",
    0,
  ],
  domainsListBySubscription: [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains",
    "Domains_ListBySubscription",
    1,
  ],
  eventSubscriptionsListGlobalBySubscription: [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
    "EventSubscriptions_ListGlobalBySubscription",
    1,
  ],
  eventSubscriptionsListRegionalBySubscription: [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
    "EventSubscriptions_ListRegionalBySubscription",
    1,
  ],
  eventSubscriptionsListRegionalBySubscriptionForTopicType: [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
    "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
    1,
  ],
  eventSubscriptionsListGlobalBySubscriptionForTopicType: [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
    "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
    1,
  ],
  topicsListBySubscription: [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics",
    "Topics_ListBySubscription",
    1,
  ],
  domainsListByResourceGroup: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains",
    "Domains_ListByResourceGroup",
    1,
  ],
  domainsDelete: [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
    "Domains_Delete",
    0,
  ],
  domainsGet: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
    "Domains_Get",
    0,
  ],
  domainsUpdate: [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
    "Domains_Update",
    2,
  ],
  domainsCreateOrUpdate: [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
    "Domains_CreateOrUpdate",
    2,
  ],
  domainsListSharedAccessKeys: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/listKeys",
    "Domains_ListSharedAccessKeys",
    0,
  ],
  domainsRegenerateKey: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/regenerateKey",
    "Domains_RegenerateKey",
    2,
  ],
  domainTopicsListByDomain: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics",
    "DomainTopics_ListByDomain",
    1,
  ],
  domainTopicsDelete: [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
    "DomainTopics_Delete",
    0,
  ],
  domainTopicsGet: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
    "DomainTopics_Get",
    0,
  ],
  domainTopicsCreateOrUpdate: [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
    "DomainTopics_CreateOrUpdate",
    0,
  ],
  eventSubscriptionsListByDomainTopic: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions",
    "EventSubscriptions_ListByDomainTopic",
    1,
  ],
  eventSubscriptionsListGlobalByResourceGroup: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
    "EventSubscriptions_ListGlobalByResourceGroup",
    1,
  ],
  eventSubscriptionsListRegionalByResourceGroup: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
    "EventSubscriptions_ListRegionalByResourceGroup",
    1,
  ],
  eventSubscriptionsListRegionalByResourceGroupForTopicType: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
    "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
    1,
  ],
  eventSubscriptionsListGlobalByResourceGroupForTopicType: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
    "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
    1,
  ],
  topicsListByResourceGroup: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
    "Topics_ListByResourceGroup",
    1,
  ],
  topicsDelete: [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    "Topics_Delete",
    0,
  ],
  topicsGet: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    "Topics_Get",
    0,
  ],
  topicsUpdate: [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    "Topics_Update",
    2,
  ],
  topicsCreateOrUpdate: [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    "Topics_CreateOrUpdate",
    2,
  ],
  topicsListSharedAccessKeys: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys",
    "Topics_ListSharedAccessKeys",
    0,
  ],
  topicsRegenerateKey: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey",
    "Topics_RegenerateKey",
    2,
  ],
  eventSubscriptionsListByResource: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
    "EventSubscriptions_ListByResource",
    1,
  ],
  topicsListEventTypes: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
    "Topics_ListEventTypes",
    0,
  ],
  eventSubscriptionsDelete: [
    "DELETE",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    "EventSubscriptions_Delete",
    0,
  ],
  eventSubscriptionsGet: [
    "GET",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    "EventSubscriptions_Get",
    0,
  ],
  eventSubscriptionsUpdate: [
    "PATCH",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    "EventSubscriptions_Update",
    2,
  ],
  eventSubscriptionsCreateOrUpdate: [
    "PUT",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    "EventSubscriptions_CreateOrUpdate",
    2,
  ],
  eventSubscriptionsGetFullUrl: [
    "POST",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
    "EventSubscriptions_GetFullUrl",
    0,
  ],
} as const satisfies Record<string, Route>;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(R).map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters of a route template. */
export type PathParams = Record<string, string | number | boolean>;

/** A path parameter value accepted by the generated methods. */
export type PathValue = string | number | boolean;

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

const PLACEHOLDER = /\{([^}]+)\}/g;

/** Keys that can mutate an object's prototype when merged or assigned. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a request body. */
export const MAX_BODY_DEPTH = 32;

/** Maximum number of values accepted for a request body. */
export const MAX_BODY_NODES = 10_000;

/** Maximum serialized request body size in characters. */
export const MAX_BODY_BYTES = 4 * 1024 * 1024;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** C0/C1 control characters, including CR and LF. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/** Percent-encoded separators, dots and NULs used to smuggle traversal. */
const ENCODED_UNSAFE = /%(?:2e|2f|5c|00)/i;

/** Raised for untrusted input that fails validation; never retried. */
class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/** True when `key` could pollute an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Rejects prototype-pollution keys plus bodies that are too deep or too large
 * to serialize safely (denial-of-service guard). Traversal is iterative so a
 * hostile body can never overflow the call stack.
 */
export function assertSafePayload(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new Error("Request body exceeds the maximum node count");
    }
    if (entry.depth > MAX_BODY_DEPTH) {
      throw new Error("Request body exceeds the maximum nesting depth");
    }
    const node = entry.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isForbiddenKey(key)) {
        throw new Error(`Unsafe request body key: ${key}`);
      }
      stack.push({ node: record[key], depth: entry.depth + 1 });
    }
  }
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new ValidationError("Invalid header name");
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new ValidationError("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSafeSegment(raw: string, label: string): void {
  if (raw.length === 0) {
    throw new Error(`Empty ${label} parameter`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Unsafe ${label} parameter: control characters`);
  }
  if (ENCODED_UNSAFE.test(raw)) {
    throw new Error(`Unsafe ${label} parameter: encoded separator`);
  }
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  assertSafeSegment(raw, "path");
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

function sanitizeScopeParam(value: PathValue): string {
  const raw = String(value).replace(/^\/+/, "").replace(/\/+$/, "");
  assertSafeSegment(raw, "scope");
  if (raw.includes("..") || raw.includes("\\") || /[?#]/.test(raw)) {
    throw new Error("Unsafe scope parameter");
  }
  return raw;
}

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/\b(Bearer|Basic|SharedAccessKey)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [redacted]"],
  [/\b(key|token|secret|sig|signature|password|authorization|access_token)=([^&\s"']+)/gi, "$1=[redacted]"],
  [/\bAccountKey=[A-Za-z0-9+/=]{8,}/gi, "AccountKey=[redacted]"],
];

/** Removes credentials and bearer tokens from text before it is surfaced. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

function safeError(error: unknown): Error {
  const raw = error instanceof Error ? error : new Error(String(error));
  const message = redactSecrets(raw.message);
  if (error instanceof ApiError) {
    return new ApiError(message, error.status, error.body);
  }
  const out = new Error(message);
  out.name = raw.name;
  return out;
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

/** `Operations_List` -> `operationsList` (the public SDK method name). */
function methodName(operationId: string): string {
  return operationId
    .replace(/_(\w)/g, (_match, char: string) => char.toUpperCase())
    .replace(/^./, (char) => char.toLowerCase());
}

/** Typed methods of {@link OrchidClient}, generated from {@link R}. */
export interface OrchidClient {
  operationsList(options?: RequestOptions): Promise<ListResult<Operation>>;
  topicTypesList(options?: RequestOptions): Promise<ListResult<TopicTypeInfo>>;
  topicTypesGet(topicTypeName: string, options?: RequestOptions): Promise<TopicTypeInfo>;
  topicTypesListEventTypes(topicTypeName: string, options?: RequestOptions): Promise<ListResult<EventType>>;
  domainsListBySubscription(
    subscriptionId: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<Domain>>;
  eventSubscriptionsListGlobalBySubscription(
    subscriptionId: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListRegionalBySubscription(
    subscriptionId: string,
    location: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListRegionalBySubscriptionForTopicType(
    subscriptionId: string,
    location: string,
    topicTypeName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListGlobalBySubscriptionForTopicType(
    subscriptionId: string,
    topicTypeName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  topicsListBySubscription(
    subscriptionId: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<Topic>>;
  domainsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<Domain>>;
  domainsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<void>;
  domainsGet(subscriptionId: string, resourceGroupName: string, domainName: string, options?: RequestOptions): Promise<Domain>;
  domainsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: DomainUpdateParameters,
    options?: RequestOptions
  ): Promise<Domain>;
  domainsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: Domain,
    options?: RequestOptions
  ): Promise<Domain>;
  domainsListSharedAccessKeys(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<DomainSharedAccessKeys>;
  domainsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: DomainRegenerateKeyRequest,
    options?: RequestOptions
  ): Promise<DomainSharedAccessKeys>;
  domainTopicsListByDomain(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<DomainTopic>>;
  domainTopicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    domainTopicName: string,
    options?: RequestOptions
  ): Promise<void>;
  domainTopicsGet(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    domainTopicName: string,
    options?: RequestOptions
  ): Promise<DomainTopic>;
  domainTopicsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    domainTopicName: string,
    options?: RequestOptions
  ): Promise<DomainTopic>;
  eventSubscriptionsListByDomainTopic(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    topicName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListGlobalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListRegionalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListRegionalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    topicTypeName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListGlobalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    topicTypeName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  topicsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<Topic>>;
  topicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options?: RequestOptions
  ): Promise<void>;
  topicsGet(subscriptionId: string, resourceGroupName: string, topicName: string, options?: RequestOptions): Promise<Topic>;
  topicsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicUpdateParameters,
    options?: RequestOptions
  ): Promise<Topic>;
  topicsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: Topic,
    options?: RequestOptions
  ): Promise<Topic>;
  topicsListSharedAccessKeys(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options?: RequestOptions
  ): Promise<TopicSharedAccessKeys>;
  topicsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicRegenerateKeyRequest,
    options?: RequestOptions
  ): Promise<TopicSharedAccessKeys>;
  eventSubscriptionsListByResource(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  topicsListEventTypes(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    options?: RequestOptions
  ): Promise<ListResult<EventType>>;
  eventSubscriptionsDelete(scope: string, eventSubscriptionName: string, options?: RequestOptions): Promise<void>;
  eventSubscriptionsGet(
    scope: string,
    eventSubscriptionName: string,
    options?: RequestOptions
  ): Promise<EventSubscription>;
  eventSubscriptionsUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscriptionUpdateParameters,
    options?: RequestOptions
  ): Promise<EventSubscription>;
  eventSubscriptionsCreateOrUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscription,
    options?: RequestOptions
  ): Promise<EventSubscription>;
  eventSubscriptionsGetFullUrl(
    scope: string,
    eventSubscriptionName: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionFullUrl>;
}

type DynamicMethod = (...args: readonly unknown[]) => Promise<unknown>;

/**
 * Typed client for the Azure Event Grid management API.
 *
 * Every operation method is generated from the {@link R} route table in the
 * constructor; the merged interface above supplies their static types, which
 * are erased at build time.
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
    const configured: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      configured[sanitizeHeaderName(name)] = value;
    }
    this.headers = configured;
    this.getAuthHeader = options.getAuthHeader;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    const self = this as unknown as Record<string, DynamicMethod>;
    for (const [method, path, operationId, kind] of Object.values(R)) {
      const arity = (path.match(/\{/g) ?? []).length;
      self[methodName(operationId)] = (...args: readonly unknown[]) => {
        const pathParams: PathParams = {};
        let index = 0;
        for (const match of path.matchAll(PLACEHOLDER)) {
          const value = args[index++] as PathValue | undefined;
          if (value !== undefined) {
            pathParams[match[1] as string] = value;
          }
        }
        const rest = args.slice(arity);
        const options = (kind === 0 ? rest[0] : rest[1]) as RequestOptions | undefined;
        const query = kind === 1 ? this.pageQuery(rest[0] as ListParams | undefined) : this.plainQuery();
        const body = kind === 2 ? rest[0] : undefined;
        return this.request(method, path, pathParams, query, body, options ?? {});
      };
    }
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    if (CONTROL_CHARS.test(pathTemplate) || !pathTemplate.startsWith("/")) {
      throw new Error("Unsafe path template");
    }
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(PLACEHOLDER, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return key === SCOPE_PARAM ? sanitizeScopeParam(value) : sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const baseSegments = basePath.split("/").filter(Boolean);
    const segments = url.pathname.split("/").filter(Boolean);
    if (segments.length < baseSegments.length || baseSegments.some((segment, i) => segments[i] !== segment)) {
      throw new Error("URL path escape blocked");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private plainQuery(): Record<string, QueryValue> {
    return { "api-version": this.apiVersion };
  }

  private pageQuery(params: ListParams | undefined): Record<string, QueryValue> {
    return { "api-version": this.apiVersion, $filter: params?.filter, $top: params?.top };
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafePayload(body);
      payload = JSON.stringify(body);
      if (payload.length > MAX_BODY_BYTES) {
        throw new Error("Request body exceeds the maximum size");
      }
    }
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const callerSignal = options.signal;
    const label = `${method} ${pathTemplate}`;

    for (let attempt = 0; ; attempt += 1) {
      if (callerSignal?.aborted) {
        throw new Error(`Request aborted: ${label}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      let delayMs = 0;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const auth = await this.getAuthHeader?.();
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const message = `HTTP ${response.status} for ${label}`;
        if (!RETRYABLE_STATUS.has(response.status) || attempt >= this.maxRetries) {
          throw new ApiError(message, response.status, parsed);
        }
        delayMs = this.retryDelay(response, attempt);
      } catch (error) {
        if (error instanceof ApiError) {
          throw safeError(error);
        }
        if (error instanceof ValidationError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw new Error(`Request aborted: ${label}`);
        }
        if (attempt >= this.maxRetries) {
          throw safeError(error);
        }
        delayMs = this.baseDelayMs * (attempt + 1);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
      await sleep(delayMs);
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
