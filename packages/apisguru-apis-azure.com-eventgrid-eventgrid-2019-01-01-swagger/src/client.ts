/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid Management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request is hardened against SSRF origin overrides, path traversal,
 * prototype pollution, CRLF header injection and secret leakage.
 */

import {
  assertSafeBaseUrl,
  assertSafeJson,
  hasControlChars,
  redact,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API version sent as the required `api-version` query parameter. */
export const API_VERSION = "2019-01-01";

/** Default service root taken from the `servers` entry of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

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

/** Path parameter values keyed by the OpenAPI template placeholder name. */
export type PathParams = Record<string, string>;

/** Per-call options. */
export interface RequestOptions {
  /** Extra query parameters merged into the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller abort signal forwarded to the underlying fetch. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version`, defaults to {@link API_VERSION}. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

/** Information about an operation returned by `Operations_List`. */
export interface OperationInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** One operation entry. */
export interface Operation {
  name?: string;
  origin?: string;
  display?: OperationInfo;
  properties?: Record<string, unknown>;
}

/** Result of `Operations_List`. */
export interface OperationsListResult {
  value?: Operation[];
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

/** A registered topic type. */
export interface TopicTypeInfo {
  id?: string;
  name?: string;
  type?: string;
  properties?: TopicTypeProperties;
}

/** Result of `TopicTypes_List`. */
export interface TopicTypesListResult {
  value?: TopicTypeInfo[];
}

/** Properties of an event type. */
export interface EventTypeProperties {
  description?: string;
  displayName?: string;
  schemaUrl?: string;
}

/** An event type published by a topic type or topic. */
export interface EventType {
  id?: string;
  name?: string;
  type?: string;
  properties?: EventTypeProperties;
}

/** Result of the event type listing operations. */
export interface EventTypesListResult {
  value?: EventType[];
}

/** Retry policy of an event subscription. */
export interface RetryPolicy {
  maxDeliveryAttempts?: number;
  eventTimeToLiveInMinutes?: number;
}

/** Filter applied to an event subscription. */
export interface EventSubscriptionFilter {
  includedEventTypes?: string[];
  isSubjectCaseSensitive?: boolean;
  subjectBeginsWith?: string;
  subjectEndsWith?: string;
}

/** Destination of an event subscription (discriminated by `endpointType`). */
export interface EventSubscriptionDestination {
  endpointType: string;
  properties?: Record<string, unknown>;
}

/** Dead letter destination of an event subscription. */
export interface DeadLetterDestination {
  endpointType: string;
  properties?: Record<string, unknown>;
}

/** Properties of an event subscription. */
export interface EventSubscriptionProperties {
  topic?: string;
  destination?: EventSubscriptionDestination;
  filter?: EventSubscriptionFilter;
  labels?: string[];
  provisioningState?: string;
  retryPolicy?: RetryPolicy;
  deadLetterDestination?: DeadLetterDestination;
}

/** An event subscription resource. */
export interface EventSubscription {
  id?: string;
  name?: string;
  type?: string;
  properties?: EventSubscriptionProperties;
}

/** Update payload for an event subscription. */
export interface EventSubscriptionUpdateParameters {
  destination?: EventSubscriptionDestination;
  filter?: EventSubscriptionFilter;
  labels?: string[];
  retryPolicy?: RetryPolicy;
  deadLetterDestination?: DeadLetterDestination;
}

/** Result of the event subscription listing operations. */
export interface EventSubscriptionsListResult {
  value?: EventSubscription[];
}

/** Full endpoint URL of an event subscription. */
export interface EventSubscriptionFullUrl {
  endpointUrl?: string;
}

/** Properties of an Event Grid topic. */
export interface TopicProperties {
  endpoint?: string;
  provisioningState?: string;
}

/** An Event Grid topic resource. */
export interface Topic {
  id?: string;
  name?: string;
  type?: string;
  location: string;
  tags?: Record<string, string>;
  properties?: TopicProperties;
}

/** Update payload for a topic. */
export interface TopicUpdateParameters {
  tags?: Record<string, string>;
}

/** Result of the topic listing operations. */
export interface TopicsListResult {
  value?: Topic[];
}

/** Shared access keys of a topic. */
export interface TopicSharedAccessKeys {
  key1?: string;
  key2?: string;
}

/** Request body of `Topics_RegenerateKey`. */
export interface TopicRegenerateKeyRequest {
  keyName: string;
}

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SKIP_ENCODE = new Set<string>(["scope"]);
const HTTP_METHOD = /^[A-Z]+$/;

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
 * Typed client for the Azure Event Grid Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const { value } = await client.topicsListBySubscription(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Expand an OpenAPI path template and attach query parameters.
   *
   * Path parameters are traversal-checked, query values are CRLF-checked and
   * the resulting origin must match the configured service root (SSRF guard).
   */
  buildUrl(path: string, params: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    if (hasControlChars(path) || !path.startsWith("/")) {
      throw new Error("Invalid request path");
    }
    const base = assertSafeBaseUrl(this.baseUrl);
    const expanded = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (typeof value !== "string" || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return sanitizePathParam(key, value, SKIP_ENCODE.has(key));
    });
    const url = new URL(`${base}${expanded.startsWith("/") ? expanded : `/${expanded}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (key === "api-version" || value === undefined || value === null || value === "") {
        continue;
      }
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        throw new Error(`Unsafe query parameter rejected: ${key}`);
      }
      const text = String(value);
      if (hasControlChars(text)) {
        throw new Error(`Invalid query parameter ${key} (control characters blocked)`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Execute any operation of the document by method and path template. */
  async request<T = unknown>(
    method: string,
    path: string,
    params: PathParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    if (!HTTP_METHOD.test(method)) {
      throw new Error("Invalid HTTP method");
    }
    const url = this.buildUrl(path, params, options.query);
    if (options.body !== undefined) {
      assertSafeJson(options.body);
    }
    const body = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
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

  /** Redact the bearer token from free-form text (error messages, logs). */
  redactSecrets(value: string): string {
    return redact(value, this.accessToken);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /providers/Microsoft.EventGrid/operations` */
  operationsList(options: RequestOptions = {}): Promise<OperationsListResult> {
    return this.request("GET", "/providers/Microsoft.EventGrid/operations", {}, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes` */
  topicTypesList(options: RequestOptions = {}): Promise<TopicTypesListResult> {
    return this.request("GET", "/providers/Microsoft.EventGrid/topicTypes", {}, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}` */
  topicTypesGet(topicTypeName: string, options: RequestOptions = {}): Promise<TopicTypeInfo> {
    return this.request("GET", "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}", { topicTypeName }, options);
  }

  /** `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes` */
  topicTypesListEventTypes(topicTypeName: string, options: RequestOptions = {}): Promise<EventTypesListResult> {
    return this.request(
      "GET",
      "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
      { topicTypeName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListGlobalBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
      { subscriptionId },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  eventSubscriptionsListRegionalBySubscription(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
      { subscriptionId, location },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListRegionalBySubscriptionForTopicType(
    subscriptionId: string,
    location: string,
    topicTypeName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
      { subscriptionId, location, topicTypeName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListGlobalBySubscriptionForTopicType(
    subscriptionId: string,
    topicTypeName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
      { subscriptionId, topicTypeName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics` */
  topicsListBySubscription(subscriptionId: string, options: RequestOptions = {}): Promise<TopicsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics",
      { subscriptionId },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListGlobalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
      { subscriptionId, resourceGroupName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions` */
  eventSubscriptionsListRegionalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
      { subscriptionId, resourceGroupName, location },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListRegionalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    topicTypeName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
      { subscriptionId, resourceGroupName, location, topicTypeName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions` */
  eventSubscriptionsListGlobalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    topicTypeName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
      { subscriptionId, resourceGroupName, topicTypeName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics` */
  topicsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<TopicsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
      { subscriptionId, resourceGroupName },
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` */
  topicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId, resourceGroupName, topicName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` */
  topicsGet(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId, resourceGroupName, topicName },
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` */
  topicsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId, resourceGroupName, topicName },
      { ...options, body }
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}` */
  topicsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: Topic,
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId, resourceGroupName, topicName },
      { ...options, body }
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys` */
  topicsListSharedAccessKeys(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys",
      { subscriptionId, resourceGroupName, topicName },
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey` */
  topicsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicRegenerateKeyRequest,
    options: RequestOptions = {}
  ): Promise<TopicSharedAccessKeys> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey",
      { subscriptionId, resourceGroupName, topicName },
      { ...options, body }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions` */
  eventSubscriptionsListByResource(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
      { subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes` */
  topicsListEventTypes(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<EventTypesListResult> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
      { subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName },
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsDelete(
    scope: string,
    eventSubscriptionName: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "DELETE",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      { scope, eventSubscriptionName },
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsGet(
    scope: string,
    eventSubscriptionName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request(
      "GET",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      { scope, eventSubscriptionName },
      options
    );
  }

  /** `PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscriptionUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request(
      "PATCH",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      { scope, eventSubscriptionName },
      { ...options, body }
    );
  }

  /** `PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}` */
  eventSubscriptionsCreateOrUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscription,
    options: RequestOptions = {}
  ): Promise<EventSubscription> {
    return this.request(
      "PUT",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      { scope, eventSubscriptionName },
      { ...options, body }
    );
  }

  /** `POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl` */
  eventSubscriptionsGetFullUrl(
    scope: string,
    eventSubscriptionName: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionFullUrl> {
    return this.request(
      "POST",
      "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
      { scope, eventSubscriptionName },
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
