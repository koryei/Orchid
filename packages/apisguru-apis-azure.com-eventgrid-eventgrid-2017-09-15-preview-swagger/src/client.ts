/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid Management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2017-09-15-preview-swagger`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of `ROWS` (`"METHOD /path operationId"`), so the
 * request machinery is generic and the bundle stays tiny:
 *
 * - `SDK_ENDPOINTS` is the parsed table (100% OpenAPI parity).
 * - `OrchidClient.exec` performs one operation by row index.
 * - Named convenience methods are installed on the prototype from the table.
 *
 * Caller-supplied values pass through the guards of `./guards` before they
 * reach a URL, a header or a request body.
 */
import {
  assertSafeBaseUrl,
  assertSafePathSegment,
  assertSafeStructure,
  isRawParam,
  isRetryable,
  redactSecrets,
  sanitizeAccessToken,
  sanitizeApiVersion,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guards";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const S = "/subscriptions/{subscriptionId}";
const E = `${S}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid`;
const T = `${E}/topics/{topicName}`;
const R =
  `${S}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}` +
  "/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid";
const Q = "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";
const P = "/providers/Microsoft.EventGrid";

/** `METHOD /path operationId` for every operation of the OpenAPI document. */
const ROWS: readonly string[] = [
  `GET ${P}/operations Operations_List`,
  `GET ${P}/topicTypes TopicTypes_List`,
  `GET ${P}/topicTypes/{topicTypeName} TopicTypes_Get`,
  `GET ${P}/topicTypes/{topicTypeName}/eventTypes TopicTypes_ListEventTypes`,
  `GET ${S}/providers/Microsoft.EventGrid/eventSubscriptions EventSubscriptions_ListGlobalBySubscription`,
  `GET ${S}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions EventSubscriptions_ListRegionalBySubscription`,
  `GET ${S}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListRegionalBySubscriptionForTopicType`,
  `GET ${S}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListGlobalBySubscriptionForTopicType`,
  `GET ${S}/providers/Microsoft.EventGrid/topics Topics_ListBySubscription`,
  `GET ${E}/eventSubscriptions EventSubscriptions_ListGlobalByResourceGroup`,
  `GET ${E}/locations/{location}/eventSubscriptions EventSubscriptions_ListRegionalByResourceGroup`,
  `GET ${E}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListRegionalByResourceGroupForTopicType`,
  `GET ${E}/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListGlobalByResourceGroupForTopicType`,
  `GET ${E}/topics Topics_ListByResourceGroup`,
  `DELETE ${T} Topics_Delete`,
  `GET ${T} Topics_Get`,
  `PATCH ${T} Topics_Update`,
  `PUT ${T} Topics_CreateOrUpdate`,
  `POST ${T}/listKeys Topics_ListSharedAccessKeys`,
  `POST ${T}/regenerateKey Topics_RegenerateKey`,
  `GET ${R}/eventSubscriptions EventSubscriptions_ListByResource`,
  `GET ${R}/eventTypes Topics_ListEventTypes`,
  `DELETE ${Q} EventSubscriptions_Delete`,
  `GET ${Q} EventSubscriptions_Get`,
  `PATCH ${Q} EventSubscriptions_Update`,
  `PUT ${Q} EventSubscriptions_Create`,
  `POST ${Q}/getFullUrl EventSubscriptions_GetFullUrl`,
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((line) => {
  const [method = "", path = "", operationId = ""] = line.split(" ");
  return { method, path, operationId };
});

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

/** Signature of a generated per-operation convenience method. */
export type OperationMethod<T = unknown> = (
  params?: Record<string, unknown>,
  options?: RequestOptions
) => Promise<T>;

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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2017-09-15-preview";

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
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const raw = (params as Record<string, unknown>)[key];
    if (raw === undefined || raw === null || raw === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const text = assertSafePathSegment(String(raw), `path parameter "${key}"`);
    if (!isRawParam(key)) {
      return encodeURIComponent(text);
    }
    return text
      .split("/")
      .filter((segment) => segment.length > 0)
      .map((segment) => encodeURIComponent(segment))
      .join("/");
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
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for an endpoint path.
   * Rejects private/loopback hosts, protocol downgrades, embedded credentials
   * and any request that would escape the configured origin.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const origin = assertSafeBaseUrl(this.baseUrl.replace(/\/$/, ""));
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("\\") || relative.includes("\u0000")) {
      throw new Error("Path contains forbidden characters");
    }
    const url = new URL(`${origin.origin}${relative}`);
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

  /**
   * Perform the operation at `index` of {@link SDK_ENDPOINTS}.
   * `params` supplies path parameters, an optional `api-version` override and
   * an optional `body` for operations that accept a request payload.
   */
  async exec<T>(index: number, params: Record<string, unknown> = {}, options: RequestOptions = {}): Promise<T> {
    const [method = "", template = ""] = (ROWS[index] ?? "").split(" ");
    const version = typeof params.apiVersion === "string" ? params.apiVersion : this.apiVersion;
    sanitizeApiVersion(version);
    return this.request<T>(method, fillPath(template, params), { "api-version": version }, params.body, options);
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
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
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
}

/** Result type of every generated operation method. */
export interface OperationResults {
  operationsList: OperationsListResult;
  topicTypesList: TopicTypesListResult;
  topicTypesGet: TopicTypeInfo;
  topicTypesListEventTypes: EventTypesListResult;
  eventSubscriptionsListGlobalBySubscription: EventSubscriptionsListResult;
  eventSubscriptionsListRegionalBySubscription: EventSubscriptionsListResult;
  eventSubscriptionsListRegionalBySubscriptionForTopicType: EventSubscriptionsListResult;
  eventSubscriptionsListGlobalBySubscriptionForTopicType: EventSubscriptionsListResult;
  topicsListBySubscription: TopicsListResult;
  eventSubscriptionsListGlobalByResourceGroup: EventSubscriptionsListResult;
  eventSubscriptionsListRegionalByResourceGroup: EventSubscriptionsListResult;
  eventSubscriptionsListRegionalByResourceGroupForTopicType: EventSubscriptionsListResult;
  eventSubscriptionsListGlobalByResourceGroupForTopicType: EventSubscriptionsListResult;
  topicsListByResourceGroup: TopicsListResult;
  topicsDelete: void;
  topicsGet: Topic;
  topicsUpdate: Topic;
  topicsCreateOrUpdate: Topic;
  topicsListSharedAccessKeys: TopicSharedAccessKeys;
  topicsRegenerateKey: TopicSharedAccessKeys;
  eventSubscriptionsListByResource: EventSubscriptionsListResult;
  topicsListEventTypes: EventTypesListResult;
  eventSubscriptionsDelete: void;
  eventSubscriptionsGet: EventSubscription;
  eventSubscriptionsUpdate: EventSubscription;
  eventSubscriptionsCreate: EventSubscription;
  eventSubscriptionsGetFullUrl: EventSubscriptionFullUrl;
}

/** Generated convenience methods, one per OpenAPI operation. */
export type OrchidClientOperations = {
  [K in keyof OperationResults]: OperationMethod<OperationResults[K]>;
};

/** The client exposes the generated methods as well as the hand-written core. */
export interface OrchidClient extends OrchidClientOperations {}

/** Operation-id to camelCase method name, e.g. `Topics_Get` to `topicsGet`. */
function methodName(operationId: string): string {
  const [head, ...rest] = operationId.split("_");
  const first = head ?? "";
  return `${first.charAt(0).toLowerCase()}${first.slice(1)}${rest.join("")}`;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

const PROTOTYPE = OrchidClient.prototype as unknown as Record<string, OperationMethod> & OrchidClient;
for (const [index, endpoint] of SDK_ENDPOINTS.entries()) {
  PROTOTYPE[methodName(endpoint.operationId)] = function operation<T>(
    this: OrchidClient,
    params: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.exec<T>(index, params, options);
  };
}
