/**
 * Zero-dependency TypeScript SDK for the Azure EventGrid Management Client.
 * Every operation is one short row of {@link SDK_ENDPOINTS}; the typed request
 * function is derived from that row, so the bundle stays tiny.
 */

import {
  assertSafeHeader,
  assertSafeSegment,
  assertSafeValue,
  assertPayloadSize,
  redactAuth,
  redactSecrets,
} from "./guard";
import { SingleFlightTokenSource, withBearerToken, type TokenSource } from "./auth";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  [
    "GET /providers/Microsoft.EventGrid/operations Operations_List",
    "GET /providers/Microsoft.EventGrid/topicTypes TopicTypes_List",
    "GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName} TopicTypes_Get",
    "GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes TopicTypes_ListEventTypes",
    "GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions EventSubscriptions_ListGlobalBySubscription",
    "GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions EventSubscriptions_ListRegionalBySubscription",
    "GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListRegionalBySubscriptionForTopicType",
    "GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListGlobalBySubscriptionForTopicType",
    "GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics Topics_ListBySubscription",
    "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions EventSubscriptions_ListGlobalByResourceGroup",
    "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions EventSubscriptions_ListRegionalByResourceGroup",
    "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListRegionalByResourceGroupForTopicType",
    "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListGlobalByResourceGroupForTopicType",
    "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics Topics_ListByResourceGroup",
    "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName} Topics_Delete",
    "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName} Topics_Get",
    "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName} Topics_CreateOrUpdate",
    "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys Topics_ListSharedAccessKeys",
    "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey Topics_RegenerateKey",
    "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions EventSubscriptions_ListByResource",
    "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes Topics_ListEventTypes",
    "DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName} EventSubscriptions_Delete",
    "GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName} EventSubscriptions_Get",
    "PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName} EventSubscriptions_Update",
    "PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName} EventSubscriptions_Create",
    "POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl EventSubscriptions_GetFullUrl",
  ] as const
).map((row) => {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
});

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
  /** Single-flight OAuth token source used instead of a static `accessToken`. */
  tokenSource?: TokenSource;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound of one backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Arguments of one {@link OrchidClient.request} call: path parameters, query and body. */
export type RequestParams = Readonly<Record<string, unknown>> & {
  readonly apiVersion?: string;
  readonly body?: unknown;
};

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
const RETRYABLE_STATUS = [429, 502, 503, 504];

function asText(params: RequestParams, name: string): string {
  const value = params[name];
  return typeof value === "string" ? value : "";
}

function seg(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  assertSafeSegment(value, label);
  return encodeURIComponent(value);
}

function scopeSeg(scope: string): string {
  const parts = scope.split("/").filter((part) => part.length > 0);
  if (parts.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  return `/${parts.map((part) => seg(part, "scope")).join("/")}`;
}

/**
 * Fill `{placeholder}` path parameters, encoding every value. A `{scope}`
 * value is normalized to a slash-joined ARM id, and its leading slash is
 * dropped when the template already provides one.
 */
export function fillPath(path: string, params: RequestParams = {}): string {
  return path.replace(/\{([^{}]+)\}/g, (match: string, name: string, offset: number) => {
    const value = asText(params, name);
    const filled = name === "scope" ? scopeSeg(value) : seg(value, name);
    return offset > 0 && path[offset - 1] === "/" && filled.startsWith("/") ? filled.slice(1) : filled;
  });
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

/** Typed client for the Azure EventGrid Management service. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenSource: TokenSource | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenSource = options.tokenSource;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      assertSafeHeader(name, value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(new URL(base).pathname.replace(/\/+$/, ""))) {
      throw new Error("URL path escaped the API root (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      assertSafeHeader(key, text);
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Execute one operation by `METHOD path` key (see {@link SDK_ENDPOINTS}). */
  request<T>(key: string, params: RequestParams = {}, options: RequestOptions = {}): Promise<T> {
    const spec = SDK_ENDPOINTS.find((entry) => `${entry.method} ${entry.path}` === key);
    if (spec === undefined) {
      throw new Error(`Unknown endpoint: ${key}`);
    }
    assertSafeValue(params);
    if (params.body !== undefined) {
      assertSafeValue(params.body);
      assertPayloadSize(params.body);
    }
    return this.call<T>(
      spec.method,
      fillPath(spec.path, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** Fetch implementation that resolves single-flight OAuth tokens when configured. */
  private transport(): FetchLike {
    const tokens = this.tokenSource;
    if (tokens === undefined) {
      return this.fetchFn;
    }
    return withBearerToken(this.fetchFn, tokens);
  }

  /** Scrub credentials from any message before it leaves the client. */
  private redact(message: string): string {
    const secrets = this.accessToken === undefined ? [] : [this.accessToken];
    return redactAuth(redactSecrets(message, secrets));
  }

  private async call<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const send = this.transport();
    const callerSignal = options.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (callerSignal !== undefined) {
        if (callerSignal.aborted) {
          controller.abort();
        } else {
          callerSignal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          assertSafeHeader(name, value);
          headers.set(name, value);
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          const token = this.accessToken.replace(/[\r\n]/g, "");
          assertSafeHeader("Authorization", token);
          headers.set("Authorization", `Bearer ${token}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await send(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const detail = error instanceof Error ? error.message : "Request failed";
        if (callerSignal?.aborted) {
          throw new Error(this.redact(`Request aborted for ${method} ${path}: ${detail}`));
        }
        if (timedOut) {
          if (attempt >= this.maxRetries) {
            throw new Error(
              this.redact(`Request timed out after ${this.timeoutMs}ms for ${method} ${path}`)
            );
          }
        } else if (attempt >= this.maxRetries) {
          throw new Error(this.redact(`Request failed for ${method} ${path}: ${detail}`));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const retryAfter = header === null ? Number.NaN : Number(header);
    const backoff = this.baseDelayMs * 2 ** attempt;
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxDelayMs);
    }
    return Math.min(backoff, this.maxDelayMs);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Build a single-flight OAuth token source for {@link ClientOptions.tokenSource}. */
export function createTokenSource(refresh: () => Promise<string>): TokenSource {
  return new SingleFlightTokenSource(refresh);
}
