/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus Resource Provider
 * (`apisguru-apis-azure.com-servicebus-2014-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact route table; the typed client surface is
 * declared (erased at compile time) and generated at runtime from that table, so
 * each OpenAPI path is present exactly once in the shipped bundle.
 */

import {
  assertSafeBaseUrl,
  assertSafeJson,
  assertSafePath,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathSegment,
  sanitizeQueryKey,
  sanitizeQueryValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value accepted in request bodies. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object accepted as a request body. */
export type JsonObject = { [key: string]: JsonValue };

/** Rights supported by a shared access authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** Sku name of a namespace. */
export type SkuName = "Basic" | "Standard" | "Premium";

/** Billing tier of a namespace sku. */
export type SkuTier = "Basic" | "Standard" | "Premium";

/** Entity availability status. */
export type EntityAvailabilityStatus = "Available" | "Limited" | "Renaming" | "Restoring" | "Unknown";

/** Entity status. */
export type EntityStatus =
  | "Active"
  | "Creating"
  | "Deleting"
  | "Disabled"
  | "ReceiveDisabled"
  | "Renaming"
  | "Restoring"
  | "SendDisabled"
  | "Unknown";

/** Reason a namespace name is unavailable. */
export type UnavailableReason =
  | "None"
  | "InvalidName"
  | "SubscriptionIsDisabled"
  | "NameInUse"
  | "NameInLockdown"
  | "TooManyNamespaceInCurrentSubscription";

/** State of a namespace. */
export type NamespaceState =
  | "Unknown"
  | "Creating"
  | "Created"
  | "Activating"
  | "Enabling"
  | "Active"
  | "Disabling"
  | "Disabled"
  | "SoftDeleting"
  | "SoftDeleted"
  | "Removing"
  | "Removed"
  | "Failed";

/** Constructor options for {@link ServiceBusClient}. */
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

/** Parameters shared by every subscription-scoped call. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters shared by every resource-group-scoped call. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters shared by every namespace-scoped call. */
export interface NamespaceParams extends ResourceGroupParams {
  namespaceName: string;
}

/** Parameters for the operations list call. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Parameters for the namespace availability calls. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  name: string;
}

/** Parameters for a call addressing one namespace authorization rule. */
export interface NamespaceRuleParams extends NamespaceParams {
  authorizationRuleName: string;
}

/** Parameters for a call addressing one event hub authorization rule. */
export interface EventHubRuleParams extends NamespaceParams {
  eventhubName: string;
  authorizationRuleName: string;
}

/** Parameters for a call addressing one event hub authorization rule list. */
export interface EventHubParams extends NamespaceParams {
  eventhubName: string;
}

/** Parameters for a call addressing one queue. */
export interface QueueParams extends NamespaceParams {
  queueName: string;
}

/** Parameters for a call addressing one queue authorization rule. */
export interface QueueRuleParams extends QueueParams {
  authorizationRuleName: string;
}

/** Parameters for a call addressing one topic. */
export interface TopicParams extends NamespaceParams {
  topicName: string;
}

/** Parameters for a call addressing one topic authorization rule. */
export interface TopicRuleParams extends TopicParams {
  authorizationRuleName: string;
}

/** Parameters for a call addressing one topic subscription. */
export interface TopicSubscriptionParams extends TopicParams {
  subscriptionName: string;
}

/** Open-ended JSON object shape shared by every Service Bus resource model. */
export interface Fields {
  [key: string]: unknown;
}

/** Sku of a namespace. */
export interface Sku extends Fields {}

/** Message count details of an entity. */
export interface MessageCountDetails extends Fields {}

/** Properties of a namespace. */
export interface NamespaceProperties extends Fields {}

/** Base resource fields shared by Service Bus resources. */
export interface ResourceBase extends Fields {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
}

/** Tracked resource fields (adds tags). */
export interface TrackedResource extends ResourceBase {
  tags?: Record<string, string>;
}

/** Description of a namespace resource. */
export interface NamespaceResource extends TrackedResource {
  properties?: NamespaceProperties;
  sku?: Sku;
}

/** Parameters supplied to create or update a namespace. */
export interface NamespaceCreateOrUpdateParameters extends Fields {
  location: string;
}

/** Parameters supplied to patch a namespace. */
export interface NamespaceUpdateParameters extends Fields {}

/** The response of the list namespaces operation. */
export interface NamespaceListResult extends Fields {}

/** Description of a Check Name availability request. */
export interface CheckNameAvailability extends Fields {
  name: string;
}

/** Description of a Check Name availability response. */
export interface CheckNameAvailabilityResult extends Fields {}

/** A Service Bus REST API operation. */
export interface Operation extends Fields {}

/** Result of the request to list Service Bus operations. */
export interface OperationListResult extends Fields {}

/** Premium messaging plan properties. */
export interface MessagingPlanProperties extends Fields {}

/** Premium messaging plan. */
export interface MessagingPlan extends TrackedResource {}

/** Properties of a queue. */
export interface QueueProperties extends Fields {}

/** Description of a queue resource. */
export interface QueueResource extends ResourceBase {
  properties?: QueueProperties;
}

/** Parameters supplied to create or update a queue. */
export interface QueueCreateOrUpdateParameters extends Fields {
  location: string;
}

/** The response of the list queues operation. */
export interface QueueListResult extends Fields {}

/** Properties of a topic. */
export interface TopicProperties extends Fields {}

/** Description of a topic resource. */
export interface TopicResource extends ResourceBase {
  properties?: TopicProperties;
}

/** Parameters supplied to create or update a topic. */
export interface TopicCreateOrUpdateParameters extends Fields {
  location: string;
}

/** The response of the list topics operation. */
export interface TopicListResult extends Fields {}

/** Properties of a subscription. */
export interface SubscriptionProperties extends Fields {}

/** Description of a subscription resource. */
export interface SubscriptionResource extends ResourceBase {
  properties?: SubscriptionProperties;
}

/** Parameters supplied to create or update a subscription. */
export interface SubscriptionCreateOrUpdateParameters extends Fields {
  location: string;
}

/** The response of the list subscriptions operation. */
export interface SubscriptionListResult extends Fields {}

/** Properties of a shared access authorization rule. */
export interface SharedAccessAuthorizationRuleProperties extends Fields {}

/** Read-only authorization rule properties. */
export interface SharedAccessAuthorizationRuleGetProperties extends Fields {}

/** Description of an authorization rule resource. */
export interface SharedAccessAuthorizationRuleResource extends ResourceBase {}

/** Description of an authorization rule resource (read view). */
export interface SharedAccessAuthorizationRuleGetResource extends ResourceBase {}

/** Parameters supplied to create or update an authorization rule. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters extends Fields {}

/** The response of the list authorization rules operation. */
export interface SharedAccessAuthorizationRuleListResult extends Fields {}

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
const DEFAULT_API_VERSION = "2014-09-01";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

/** Every OpenAPI operation as `<METHOD> <path> <operationId>`. */
const ROUTES = [
  "GET /providers/Microsoft.ServiceBus/operations Operations_List",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameAvailability Namespaces_CheckNameAvailability",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameSpaceAvailability Namespaces_CheckNameSpaceAvailability",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces Namespaces_ListBySubscription",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces Namespaces_ListByResourceGroup",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName} Namespaces_Delete",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName} Namespaces_Get",
  "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName} Namespaces_Update",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName} Namespaces_CreateOrUpdate",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules Namespaces_ListAuthorizationRules",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules Namespaces_ListPostAuthorizationRules",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName} Namespaces_DeleteAuthorizationRule",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName} Namespaces_GetAuthorizationRule",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName} Namespaces_PostAuthorizationRule",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName} Namespaces_CreateOrUpdateAuthorizationRule",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/eventhubs/{eventhubName}/authorizationRules EventHub_ListAuthorizationRules",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/eventhubs/{eventhubName}/authorizationRules/{authorizationRuleName} EventHub_GetAuthorizationRule",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/messagingplan MessagingPlan_Get",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/messagingplan MessagingPlan_CreateOrUpdate",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues Queues_ListAll",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName} Queues_Delete",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName} Queues_Get",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName} Queues_CreateOrUpdate",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules Queues_ListAuthorizationRules",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName} Queues_DeleteAuthorizationRule",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName} Queues_GetAuthorizationRule",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName} Queues_PostAuthorizationRule",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName} Queues_CreateOrUpdateAuthorizationRule",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics Topics_ListAll",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName} Topics_Delete",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName} Topics_Get",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName} Topics_CreateOrUpdate",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules Topics_ListAuthorizationRules",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName} Topics_DeleteAuthorizationRule",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName} Topics_GetAuthorizationRule",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName} Topics_PostAuthorizationRule",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName} Topics_CreateOrUpdateAuthorizationRule",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions Subscriptions_ListAll",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName} Subscriptions_Delete",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName} Subscriptions_Get",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName} Subscriptions_CreateOrUpdate",
];

function splitRoute(route: string): EndpointSpec {
  const [method, path, operationId] = route.split(" ");
  return { method: method ?? "GET", path: path ?? "/", operationId: operationId ?? "" };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(splitRoute);

/** Method name derived from an operation id (`Namespaces_Get` -> `namespacesGet`). */
function methodName(operationId: string): string {
  return operationId
    .split("_")
    .map((part, index) => (index === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part))
    .join("");
}

const OPERATIONS: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [methodName(endpoint.operationId), endpoint])
);

function fillPath(path: string, params: Record<string, unknown>): string {
  return path.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    return sanitizePathSegment(typeof value === "string" ? value : "", key);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Service Bus Resource Provider.
 *
 * @example
 * const client = new ServiceBusClient({ accessToken: token });
 * const namespaces = await client.namespacesListByResourceGroup({ subscriptionId, resourceGroupName });
 */
export class ServiceBusClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsed = assertSafeBaseUrl(rawBase);
    this.baseUrl = parsed.origin + (rawBase.endsWith("/") ? "/" : "");
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const [name, endpoint] of OPERATIONS) {
      Object.defineProperty(this, name, {
        value: (...args: unknown[]): Promise<unknown> => this.call(endpoint, args),
        enumerable: false,
      });
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const safePath = assertSafePath(path);
    const relative = safePath.startsWith("/") ? safePath : `/${safePath}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryKey(key), sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  private async call(endpoint: EndpointSpec, args: unknown[]): Promise<unknown> {
    const params = (args[0] ?? {}) as Record<string, unknown>;
    const withBody = endpoint.method === "PUT" || endpoint.method === "PATCH";
    let body = withBody ? args[1] : undefined;
    if (!withBody && endpoint.method === "POST" && typeof params.name === "string") {
      body = { name: params.name };
    }
    const options = (withBody ? args[2] : args[1]) as RequestOptions | undefined;
    const apiVersion = typeof params.apiVersion === "string" ? params.apiVersion : this.apiVersion;
    return this.request(
      endpoint.method,
      fillPath(endpoint.path, params),
      { "api-version": apiVersion },
      body,
      options ?? {}
    );
  }

  private safeMessage(error: unknown): string {
    const raw = error instanceof Error ? error.message : "Request failed";
    return redactSecret(raw, this.accessToken);
  }

  private parseBody(text: string, ok: boolean): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, redactSecret(text, this.accessToken));
      }
      return redactSecret(text, this.accessToken);
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const seconds = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafeJson(body);
    }
    if (options.signal?.aborted === true) {
      throw new Error(`Request aborted: ${method} ${path}`);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value, key));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken, "Authorization")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = this.parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecret(`HTTP ${response.status} for ${method} ${path}`, this.accessToken),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(this.safeMessage(error));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Typed surface generated from the route table (declaration only, erased at runtime). */
export interface ServiceBusClient {
  operationsList(params?: OperationsListParams, options?: RequestOptions): Promise<OperationListResult>;
  namespacesCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  namespacesCheckNameSpaceAvailability(
    params: CheckNameAvailabilityParams,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  namespacesListBySubscription(params: SubscriptionParams, options?: RequestOptions): Promise<NamespaceListResult>;
  namespacesListByResourceGroup(params: ResourceGroupParams, options?: RequestOptions): Promise<NamespaceListResult>;
  namespacesDelete(params: NamespaceParams, options?: RequestOptions): Promise<void>;
  namespacesGet(params: NamespaceParams, options?: RequestOptions): Promise<NamespaceResource>;
  namespacesUpdate(
    params: NamespaceParams,
    body: NamespaceUpdateParameters,
    options?: RequestOptions
  ): Promise<NamespaceResource>;
  namespacesCreateOrUpdate(
    params: NamespaceParams,
    body: NamespaceCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<NamespaceResource>;
  namespacesListAuthorizationRules(
    params: NamespaceParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  namespacesListPostAuthorizationRules(
    params: NamespaceParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  namespacesDeleteAuthorizationRule(params: NamespaceRuleParams, options?: RequestOptions): Promise<void>;
  namespacesGetAuthorizationRule(
    params: NamespaceRuleParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleGetResource>;
  namespacesPostAuthorizationRule(
    params: NamespaceRuleParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  namespacesCreateOrUpdateAuthorizationRule(
    params: NamespaceRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  eventHubListAuthorizationRules(
    params: EventHubParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  eventHubGetAuthorizationRule(
    params: EventHubRuleParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  messagingPlanGet(params: NamespaceParams, options?: RequestOptions): Promise<MessagingPlan>;
  messagingPlanCreateOrUpdate(
    params: NamespaceParams,
    body: MessagingPlan,
    options?: RequestOptions
  ): Promise<MessagingPlan>;
  queuesListAll(params: NamespaceParams, options?: RequestOptions): Promise<QueueListResult>;
  queuesDelete(params: QueueParams, options?: RequestOptions): Promise<void>;
  queuesGet(params: QueueParams, options?: RequestOptions): Promise<QueueResource>;
  queuesCreateOrUpdate(
    params: QueueParams,
    body: QueueCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<QueueResource>;
  queuesListAuthorizationRules(
    params: QueueParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  queuesDeleteAuthorizationRule(params: QueueRuleParams, options?: RequestOptions): Promise<void>;
  queuesGetAuthorizationRule(
    params: QueueRuleParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleGetResource>;
  queuesPostAuthorizationRule(
    params: QueueRuleParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  queuesCreateOrUpdateAuthorizationRule(
    params: QueueRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  topicsListAll(params: NamespaceParams, options?: RequestOptions): Promise<TopicListResult>;
  topicsDelete(params: TopicParams, options?: RequestOptions): Promise<void>;
  topicsGet(params: TopicParams, options?: RequestOptions): Promise<TopicResource>;
  topicsCreateOrUpdate(
    params: TopicParams,
    body: TopicCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<TopicResource>;
  topicsListAuthorizationRules(
    params: TopicParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  topicsDeleteAuthorizationRule(params: TopicRuleParams, options?: RequestOptions): Promise<void>;
  topicsGetAuthorizationRule(
    params: TopicRuleParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleGetResource>;
  topicsPostAuthorizationRule(
    params: TopicRuleParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  topicsCreateOrUpdateAuthorizationRule(
    params: TopicRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  subscriptionsListAll(params: TopicParams, options?: RequestOptions): Promise<SubscriptionListResult>;
  subscriptionsDelete(params: TopicSubscriptionParams, options?: RequestOptions): Promise<void>;
  subscriptionsGet(params: TopicSubscriptionParams, options?: RequestOptions): Promise<SubscriptionResource>;
  subscriptionsCreateOrUpdate(
    params: TopicSubscriptionParams,
    body: SubscriptionCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<SubscriptionResource>;
}

/** Convenience factory mirroring `new ServiceBusClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceBusClient {
  return new ServiceBusClient(options);
}
