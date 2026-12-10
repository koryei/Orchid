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
  /** Single-flight async token source, refreshed at most once on `401`. */
  accessTokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum response body size in bytes (default 4194304). */
  maxResponseBytes?: number;
  /** Maximum accepted JSON nesting depth (default 48). */
  maxJsonDepth?: number;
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = typeof body === "string" ? redactSecrets(body) : redactSensitive(body);
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const DEFAULT_MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const DEFAULT_MAX_JSON_DEPTH = 48;
const MAX_TEXT_SCAN = 8192;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const QUERY_NAME = /^[A-Za-z0-9_$.-]+$/;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_KEYS = new Set([
  "authorization",
  "accesstoken",
  "token",
  "id_token",
  "key",
  "key1",
  "key2",
  "password",
  "secret",
  "sig",
  "client_secret",
  "clientsecret",
  "apikey",
  "api-key",
]);
const JWT_SHAPE = /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\b/g;
const TOKEN_SHAPE = /\b(?:bearer|basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi;
const SECRET_QUERY = /([?&](?:sig|se|token|access_token|id_token|code|key|apikey|api[-_]?key|password)=)[^&\s"']+/gi;
const SECRET_FIELD =
  /("(?:key1|key2|accessToken|authorization|client_secret|clientSecret|password|token)"\s*:\s*")[^"]*(")/gi;

/**
 * Strip bearer tokens, JWTs and secret query/JSON values from free-form text
 * before it can reach an error message, a log line or an MCP tool result.
 */
export function redactSecrets(text: string): string {
  if (text.length === 0) {
    return text;
  }
  const bounded = text.length > MAX_TEXT_SCAN ? text.slice(0, MAX_TEXT_SCAN) : text;
  return bounded
    .replace(JWT_SHAPE, "[REDACTED]")
    .replace(TOKEN_SHAPE, "Bearer [REDACTED]")
    .replace(SECRET_QUERY, "$1[REDACTED]")
    .replace(SECRET_FIELD, "$1[REDACTED]$2");
}

function define(target: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, { value, enumerable: true, configurable: true, writable: true });
}

/**
 * Recursively redact credential-bearing values: text matching a token shape and
 * any value stored under a secret-looking key. Non-secret values are preserved.
 */
function redactSensitive(value: unknown, key = "", depth = 0): unknown {
  if (depth > DEFAULT_MAX_JSON_DEPTH) {
    return "[REDACTED]";
  }
  if (typeof value === "string") {
    return SECRET_KEYS.has(key.toLowerCase()) ? "[REDACTED]" : redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactSensitive(entry, key, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const entryKey of Object.keys(source)) {
      define(target, entryKey, redactSensitive(source[entryKey], entryKey, depth + 1));
    }
    return target;
  }
  return value;
}

function assertHeaderName(name: string): string {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function assertSafeText(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in parameter: ${label}`);
  }
  const decoded = decodeFully(value);
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error(`Invalid control character in parameter: ${label}`);
  }
  if (decoded.includes("..")) {
    throw new Error(`Path traversal rejected in parameter: ${label}`);
  }
  return decoded;
}

function encodeSegment(value: string, label: string): string {
  const decoded = assertSafeText(value, label);
  if (decoded.includes("/") || decoded.includes("\\")) {
    throw new Error(`Invalid path separator in path parameter: ${label}`);
  }
  return encodeURIComponent(decoded);
}

function scopeSegment(scope: string): string {
  const decoded = assertSafeText(scope, "scope");
  if (decoded.includes("\\")) {
    throw new Error("Invalid path separator in path parameter: scope");
  }
  const trimmed = decoded.replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  for (const part of trimmed.split("/")) {
    if (part.length === 0 || part === "." || part === "..") {
      throw new Error("Path traversal rejected in path parameter: scope");
    }
  }
  return trimmed;
}

function sanitizeNode(value: unknown, depth: number, maxDepth: number): unknown {
  if (depth > maxDepth) {
    throw new RangeError(`JSON nesting depth exceeds the ${maxDepth} level limit`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeNode(entry, depth + 1, maxDepth));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      define(target, key, sanitizeNode(source[key], depth + 1, maxDepth));
    }
    return target;
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number, maxDepth: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const ok = status >= 200 && status < 300;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, redactSecrets(text.slice(0, 512)));
    }
    return redactSecrets(text.slice(0, 2048));
  }
  let sanitized: unknown;
  try {
    sanitized = sanitizeNode(parsed, 0, maxDepth);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON payload";
    throw new ApiError(message, status, undefined);
  }
  return ok ? sanitized : redactSensitive(sanitized);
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
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly maxJsonDepth: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | null = null;
  private tokenPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.accessTokenProvider;
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      define(headers, key, value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.maxJsonDepth = options.maxJsonDepth ?? DEFAULT_MAX_JSON_DEPTH;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    const origin = new URL(base);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    if (url.username.length > 0 || url.password.length > 0 || origin.username.length > 0 || origin.password.length > 0) {
      throw new Error("Credentials in URL are not allowed");
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      if (!QUERY_NAME.test(key)) {
        throw new Error(`Invalid query parameter name: ${key.slice(0, 32)}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARS.test(text)) {
          throw new Error(`Invalid control character in query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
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

  /**
   * Resolve the bearer token exactly once under concurrency: every caller that
   * races while a refresh is in-flight awaits the same promise.
   */
  private resolveToken(forceRefresh: boolean): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return Promise.resolve(this.accessToken);
    }
    if (!forceRefresh && this.cachedToken !== null) {
      return Promise.resolve(this.cachedToken);
    }
    if (this.tokenPromise === null) {
      const pending = this.tokenProvider()
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.tokenPromise = null;
        });
      this.tokenPromise = pending;
    }
    return this.tokenPromise;
  }

  private async readBody(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new ApiError("Response body exceeds the configured size limit", response.status, undefined);
    }
    if (response.body === null) {
      return "";
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value !== undefined) {
        total += value.byteLength;
        if (total > this.maxResponseBytes) {
          await reader.cancel();
          throw new ApiError("Response body exceeds the configured size limit", response.status, undefined);
        }
        chunks.push(value);
      }
    }
    const buffer = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      buffer.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(buffer);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeNode(body, 0, this.maxJsonDepth));
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken(false);
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await this.readBody(response);
        const parsed = parseBody(text, response.status, this.maxJsonDepth);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && this.tokenProvider !== undefined) {
          refreshed = true;
          this.cachedToken = null;
          await this.resolveToken(true);
          continue;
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
