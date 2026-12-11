/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid Management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request is hardened against SSRF origin overrides, path traversal,
 * prototype pollution, CRLF header injection and secret leakage.
 *
 * The 27 OpenAPI operations are not written out one by one: they live in a
 * compact table (see `tail.ts`) from which the endpoint manifest, the typed
 * methods and the MCP tools are all derived.
 */
import { installOperations } from "./ops-local";
import {
  assertSafeBaseUrl,
  assertSafeJson,
  hasControlChars,
  redact,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "./security";
import { ROWS } from "./tail";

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
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => ({
  method: row.m,
  path: row.p,
  operationId: row.o,
}));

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

/** One operation entry returned by `Operations_List`. */
export interface Operation {
  name?: string;
  origin?: string;
  display?: Record<string, unknown>;
  properties?: Record<string, unknown>;
}

/** Result of `Operations_List`. */
export interface OperationsListResult {
  value?: Operation[];
}

/** A registered topic type. */
export interface TopicTypeInfo {
  id?: string;
  name?: string;
  type?: string;
  properties?: Record<string, unknown>;
}

/** Result of `TopicTypes_List`. */
export interface TopicTypesListResult {
  value?: TopicTypeInfo[];
}

/** An event type published by a topic type or topic. */
export interface EventType {
  id?: string;
  name?: string;
  type?: string;
  properties?: Record<string, unknown>;
}

/** Result of the event type listing operations. */
export interface EventTypesListResult {
  value?: EventType[];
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
    const url = new URL(`${base}${expanded}`);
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

    for (let attempt = 0; ; attempt += 1) {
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

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (!RETRYABLE_STATUS.has(response.status) || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        await sleep(this.retryDelay(response, attempt));
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
}

/**
 * Typed operation methods, one per OpenAPI operation. They are installed on
 * the prototype from the operation table at module load, so call sites are
 * fully typed while the runtime implementation stays one generic dispatcher.
 */
export interface OrchidClient {
  operationsList(options?: RequestOptions): Promise<OperationsListResult>;
  topicTypesList(options?: RequestOptions): Promise<TopicTypesListResult>;
  topicTypesGet(topicTypeName: string, options?: RequestOptions): Promise<TopicTypeInfo>;
  topicTypesListEventTypes(topicTypeName: string, options?: RequestOptions): Promise<EventTypesListResult>;
  eventSubscriptionsListGlobalBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionsListResult>;
  eventSubscriptionsListRegionalBySubscription(
    subscriptionId: string,
    location: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionsListResult>;
  eventSubscriptionsListRegionalBySubscriptionForTopicType(
    subscriptionId: string,
    location: string,
    topicTypeName: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionsListResult>;
  eventSubscriptionsListGlobalBySubscriptionForTopicType(
    subscriptionId: string,
    topicTypeName: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionsListResult>;
  topicsListBySubscription(subscriptionId: string, options?: RequestOptions): Promise<TopicsListResult>;
  eventSubscriptionsListGlobalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionsListResult>;
  eventSubscriptionsListRegionalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionsListResult>;
  eventSubscriptionsListRegionalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    topicTypeName: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionsListResult>;
  eventSubscriptionsListGlobalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    topicTypeName: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionsListResult>;
  topicsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<TopicsListResult>;
  topicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options?: RequestOptions
  ): Promise<unknown>;
  topicsGet(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options?: RequestOptions
  ): Promise<Topic>;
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
    options?: RequestOptions
  ): Promise<EventSubscriptionsListResult>;
  topicsListEventTypes(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    options?: RequestOptions
  ): Promise<EventTypesListResult>;
  eventSubscriptionsDelete(scope: string, eventSubscriptionName: string, options?: RequestOptions): Promise<unknown>;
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

installOperations(ROWS, OrchidClient.prototype);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
