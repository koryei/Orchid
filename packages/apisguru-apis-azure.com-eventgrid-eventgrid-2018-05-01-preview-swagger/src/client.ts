/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management API.
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePath,
  assertSafePathValue,
  assertSafePayload,
  isUnsafeKey,
  redactSecrets,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VERSION = "2018-05-01-preview";
const DEFAULT_BASE_URL = "https://management.azure.com";

const P = "/providers/Microsoft.EventGrid";
const S = "/subscriptions/{subscriptionId}";
const R = "/resourceGroups/{resourceGroupName}";
const L = `${P}/locations/{location}`;
const TT = `${P}/topicTypes/{topicTypeName}`;
const LT = `${L}/topicTypes/{topicTypeName}`;
const SR = `${S}${R}`;
const T = `${SR}${P}/topics/{topicName}`;
const E = `/{scope}${P}/eventSubscriptions/{eventSubscriptionName}`;
const X = `${SR}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}${P}`;

const e = (method: string, path: string, operationId: string): EndpointSpec => ({ method, path, operationId });

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  e("GET", `${P}/operations`, "Operations_List"),
  e("GET", `${P}/topicTypes`, "TopicTypes_List"),
  e("GET", TT, "TopicTypes_Get"),
  e("GET", `${TT}/eventTypes`, "TopicTypes_ListEventTypes"),
  e("GET", `${S}${P}/eventSubscriptions`, "EventSubscriptions_ListGlobalBySubscription"),
  e("GET", `${S}${L}/eventSubscriptions`, "EventSubscriptions_ListRegionalBySubscription"),
  e("GET", `${S}${LT}/eventSubscriptions`, "EventSubscriptions_ListRegionalBySubscriptionForTopicType"),
  e("GET", `${S}${TT}/eventSubscriptions`, "EventSubscriptions_ListGlobalBySubscriptionForTopicType"),
  e("GET", `${S}${P}/topics`, "Topics_ListBySubscription"),
  e("GET", `${SR}${P}/eventSubscriptions`, "EventSubscriptions_ListGlobalByResourceGroup"),
  e("GET", `${SR}${L}/eventSubscriptions`, "EventSubscriptions_ListRegionalByResourceGroup"),
  e("GET", `${SR}${LT}/eventSubscriptions`, "EventSubscriptions_ListRegionalByResourceGroupForTopicType"),
  e("GET", `${SR}${TT}/eventSubscriptions`, "EventSubscriptions_ListGlobalByResourceGroupForTopicType"),
  e("GET", `${SR}${P}/topics`, "Topics_ListByResourceGroup"),
  e("DELETE", T, "Topics_Delete"),
  e("GET", T, "Topics_Get"),
  e("PATCH", T, "Topics_Update"),
  e("PUT", T, "Topics_CreateOrUpdate"),
  e("POST", `${T}/listKeys`, "Topics_ListSharedAccessKeys"),
  e("POST", `${T}/regenerateKey`, "Topics_RegenerateKey"),
  e("GET", `${X}/eventSubscriptions`, "EventSubscriptions_ListByResource"),
  e("GET", `${X}/eventTypes`, "Topics_ListEventTypes"),
  e("DELETE", E, "EventSubscriptions_Delete"),
  e("GET", E, "EventSubscriptions_Get"),
  e("PATCH", E, "EventSubscriptions_Update"),
  e("PUT", E, "EventSubscriptions_CreateOrUpdate"),
  e("POST", `${E}/getFullUrl`, "EventSubscriptions_GetFullUrl"),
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
  /** Azure API version forwarded as `api-version`. */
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
  /** Async credential source; refreshes are single-flight across concurrent calls. */
  getToken?: (signal?: AbortSignal) => Promise<string>;
  /** Scheme prefixed to the token (default `Bearer`). */
  tokenScheme?: string;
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

const RETRYABLE = new Set<number>([429, 502, 503, 504]);

/** Substitute `{name}` placeholders in order, encoding each value (slash-safe `scope`). */
function fill(template: string, values: readonly string[]): string {
  let index = 0;
  const path = template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values[index++];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing or empty path parameter: ${name}`);
    }
    assertSafePathValue(name, value);
    const encoded = encodeURIComponent(value);
    return name === "scope" ? encoded.replace(/%2F/gi, "/") : encoded;
  });
  assertSafePath(path);
  return path;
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
      throw new ApiError("Malformed JSON response", 200, redactSecrets(text.slice(0, 512)));
    }
    return redactSecrets(text);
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
  private readonly getToken?: (signal?: AbortSignal) => Promise<string>;
  private readonly tokenScheme: string;
  private tokenPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.getToken = options.getToken;
    this.tokenScheme = options.tokenScheme ?? "Bearer";
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path.startsWith("/") ? path : `/${path}`);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    let url: URL;
    try {
      url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isUnsafeKey(key)) {
        throw new Error(`Invalid query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  operationsList(o: RequestOptions = {}): Promise<ListResult<Operation>> {
    return this.request("GET", `${P}/operations`, undefined, o);
  }

  topicTypesList(o: RequestOptions = {}): Promise<ListResult<TopicTypeInfo>> {
    return this.request("GET", `${P}/topicTypes`, undefined, o);
  }

  topicTypesGet(topicTypeName: string, o: RequestOptions = {}): Promise<TopicTypeInfo> {
    return this.request("GET", TT, undefined, o, topicTypeName);
  }

  topicTypesListEventTypes(topicTypeName: string, o: RequestOptions = {}): Promise<ListResult<EventType>> {
    return this.request("GET", `${TT}/eventTypes`, undefined, o, topicTypeName);
  }

  eventSubscriptionsListGlobalBySubscription(
    subscriptionId: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request("GET", `${S}${P}/eventSubscriptions`, undefined, o, subscriptionId);
  }

  eventSubscriptionsListRegionalBySubscription(
    subscriptionId: string,
    location: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request("GET", `${S}${L}/eventSubscriptions`, undefined, o, subscriptionId, location);
  }

  eventSubscriptionsListRegionalBySubscriptionForTopicType(
    subscriptionId: string,
    location: string,
    topicTypeName: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request("GET", `${S}${LT}/eventSubscriptions`, undefined, o, subscriptionId, location, topicTypeName);
  }

  eventSubscriptionsListGlobalBySubscriptionForTopicType(
    subscriptionId: string,
    topicTypeName: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request("GET", `${S}${TT}/eventSubscriptions`, undefined, o, subscriptionId, topicTypeName);
  }

  topicsListBySubscription(subscriptionId: string, o: RequestOptions = {}): Promise<ListResult<Topic>> {
    return this.request("GET", `${S}${P}/topics`, undefined, o, subscriptionId);
  }

  eventSubscriptionsListGlobalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request("GET", `${SR}${P}/eventSubscriptions`, undefined, o, subscriptionId, resourceGroupName);
  }

  eventSubscriptionsListRegionalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request("GET", `${SR}${L}/eventSubscriptions`, undefined, o, subscriptionId, resourceGroupName, location);
  }

  eventSubscriptionsListRegionalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    topicTypeName: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${SR}${LT}/eventSubscriptions`,
      undefined,
      o,
      subscriptionId,
      resourceGroupName,
      location,
      topicTypeName
    );
  }

  eventSubscriptionsListGlobalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    topicTypeName: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${SR}${TT}/eventSubscriptions`,
      undefined,
      o,
      subscriptionId,
      resourceGroupName,
      topicTypeName
    );
  }

  topicsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    o: RequestOptions = {}
  ): Promise<ListResult<Topic>> {
    return this.request("GET", `${SR}${P}/topics`, undefined, o, subscriptionId, resourceGroupName);
  }

  topicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    o: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", T, undefined, o, subscriptionId, resourceGroupName, topicName);
  }

  topicsGet(subscriptionId: string, resourceGroupName: string, topicName: string, o: RequestOptions = {}): Promise<Topic> {
    return this.request("GET", T, undefined, o, subscriptionId, resourceGroupName, topicName);
  }

  topicsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicUpdateParameters,
    o: RequestOptions = {}
  ): Promise<Topic> {
    return this.request("PATCH", T, body, o, subscriptionId, resourceGroupName, topicName);
  }

  topicsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: Topic,
    o: RequestOptions = {}
  ): Promise<Topic> {
    return this.request("PUT", T, body, o, subscriptionId, resourceGroupName, topicName);
  }

  topicsListSharedAccessKeys(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    o: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.request("POST", `${T}/listKeys`, undefined, o, subscriptionId, resourceGroupName, topicName);
  }

  topicsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicRegenerateKeyRequest,
    o: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.request("POST", `${T}/regenerateKey`, body, o, subscriptionId, resourceGroupName, topicName);
  }

  eventSubscriptionsListByResource(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventSubscription>> {
    return this.request(
      "GET",
      `${X}/eventSubscriptions`,
      undefined,
      o,
      subscriptionId,
      resourceGroupName,
      providerNamespace,
      resourceTypeName,
      resourceName
    );
  }

  topicsListEventTypes(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    o: RequestOptions = {}
  ): Promise<ListResult<EventType>> {
    return this.request(
      "GET",
      `${X}/eventTypes`,
      undefined,
      o,
      subscriptionId,
      resourceGroupName,
      providerNamespace,
      resourceTypeName,
      resourceName
    );
  }

  eventSubscriptionsDelete(scope: string, eventSubscriptionName: string, o: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", E, undefined, o, scope, eventSubscriptionName);
  }

  eventSubscriptionsGet(scope: string, eventSubscriptionName: string, o: RequestOptions = {}): Promise<EventSubscription> {
    return this.request("GET", E, undefined, o, scope, eventSubscriptionName);
  }

  eventSubscriptionsUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscriptionUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request("PATCH", E, body, o, scope, eventSubscriptionName);
  }

  eventSubscriptionsCreateOrUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscription,
    o: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request("PUT", E, body, o, scope, eventSubscriptionName);
  }

  eventSubscriptionsGetFullUrl(
    scope: string,
    eventSubscriptionName: string,
    o: RequestOptions = {}
  ): Promise<EventSubscriptionFullUrl> {
    return this.request("POST", `${E}/getFullUrl`, undefined, o, scope, eventSubscriptionName);
  }

  /** Single-flight credential refresh shared by every concurrent request. */
  private credential(): Promise<string> {
    if (!this.getToken) {
      return Promise.resolve("");
    }
    if (this.tokenPromise === null) {
      const pending = this.getToken().then(
        (token) => {
          this.tokenPromise = null;
          if (typeof token !== "string" || token.length === 0) {
            throw new Error("Credential refresh returned an empty token");
          }
          assertSafeHeaderValue(token);
          return token;
        },
        (error: unknown) => {
          this.tokenPromise = null;
          throw error;
        }
      );
      this.tokenPromise = pending;
    }
    return this.tokenPromise;
  }

  private async request<T>(
    method: string,
    template: string,
    body: unknown,
    options: RequestOptions,
    ...values: string[]
  ): Promise<T> {
    const path = fill(template, values);
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeHeaderName(key);
          assertSafeHeaderValue(value);
          headers.set(key, value);
        }
        const token = await this.credential();
        if (token.length > 0) {
          headers.set("authorization", `${this.tokenScheme} ${token}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? new Error(redactSecrets(error.message)) : new Error("Request failed");
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
