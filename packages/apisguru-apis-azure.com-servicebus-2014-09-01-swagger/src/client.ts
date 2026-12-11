/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus Resource Provider
 * (`apisguru-apis-azure.com-servicebus-2014-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ServiceBus/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameAvailability",
    operationId: "Namespaces_CheckNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameSpaceAvailability",
    operationId: "Namespaces_CheckNameSpaceAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces",
    operationId: "Namespaces_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces",
    operationId: "Namespaces_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
    operationId: "Namespaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
    operationId: "Namespaces_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
    operationId: "Namespaces_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
    operationId: "Namespaces_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules",
    operationId: "Namespaces_ListAuthorizationRules",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules",
    operationId: "Namespaces_ListPostAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_PostAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/eventhubs/{eventhubName}/authorizationRules",
    operationId: "EventHub_ListAuthorizationRules",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/eventhubs/{eventhubName}/authorizationRules/{authorizationRuleName}",
    operationId: "EventHub_GetAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/messagingplan",
    operationId: "MessagingPlan_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/messagingplan",
    operationId: "MessagingPlan_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues",
    operationId: "Queues_ListAll",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}",
    operationId: "Queues_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}",
    operationId: "Queues_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}",
    operationId: "Queues_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules",
    operationId: "Queues_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}",
    operationId: "Queues_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}",
    operationId: "Queues_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}",
    operationId: "Queues_PostAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}",
    operationId: "Queues_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics",
    operationId: "Topics_ListAll",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}",
    operationId: "Topics_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}",
    operationId: "Topics_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}",
    operationId: "Topics_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules",
    operationId: "Topics_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName}",
    operationId: "Topics_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName}",
    operationId: "Topics_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName}",
    operationId: "Topics_PostAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName}",
    operationId: "Topics_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions",
    operationId: "Subscriptions_ListAll",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}",
    operationId: "Subscriptions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}",
    operationId: "Subscriptions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}",
    operationId: "Subscriptions_CreateOrUpdate",
  },
];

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

/** Sku of a namespace. */
export interface Sku {
  capacity?: number;
  name?: SkuName;
  tier: SkuTier;
}

/** Message count details of an entity. */
export interface MessageCountDetails {
  activeMessageCount?: number;
  deadLetterMessageCount?: number;
  scheduledMessageCount?: number;
  transferDeadLetterMessageCount?: number;
  transferMessageCount?: number;
}

/** Properties of a namespace. */
export interface NamespaceProperties {
  createACSNamespace?: boolean;
  createdAt?: string;
  enabled?: boolean;
  provisioningState?: string;
  serviceBusEndpoint?: string;
  status?: NamespaceState;
  updatedAt?: string;
}

/** Base resource fields shared by Service Bus resources. */
export interface ResourceBase {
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
export interface NamespaceCreateOrUpdateParameters {
  location: string;
  properties?: NamespaceProperties;
  sku?: Sku;
  tags?: Record<string, string>;
}

/** Parameters supplied to patch a namespace. */
export interface NamespaceUpdateParameters {
  sku?: Sku;
  tags?: Record<string, string>;
}

/** The response of the list namespaces operation. */
export interface NamespaceListResult {
  nextLink?: string;
  value?: NamespaceResource[];
}

/** Description of a Check Name availability request. */
export interface CheckNameAvailability {
  name: string;
}

/** Description of a Check Name availability response. */
export interface CheckNameAvailabilityResult {
  message?: string;
  nameAvailable?: boolean;
  reason?: UnavailableReason;
}

/** A Service Bus REST API operation. */
export interface Operation {
  display?: {
    operation?: string;
    provider?: string;
    resource?: string;
  };
  name?: string;
}

/** Result of the request to list Service Bus operations. */
export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

/** Premium messaging plan properties. */
export interface MessagingPlanProperties {
  revision?: number;
  selectedEventHubUnit?: number;
  sku?: number;
  updatedAt?: string;
}

/** Premium messaging plan. */
export interface MessagingPlan extends TrackedResource {
  properties?: MessagingPlanProperties;
}

/** Properties of a queue. */
export interface QueueProperties {
  accessedAt?: string;
  autoDeleteOnIdle?: string;
  countDetails?: MessageCountDetails;
  createdAt?: string;
  deadLetteringOnMessageExpiration?: boolean;
  defaultMessageTimeToLive?: string;
  duplicateDetectionHistoryTimeWindow?: string;
  enableBatchedOperations?: boolean;
  enableExpress?: boolean;
  enablePartitioning?: boolean;
  entityAvailabilityStatus?: EntityAvailabilityStatus;
  isAnonymousAccessible?: boolean;
  lockDuration?: string;
  maxDeliveryCount?: number;
  maxSizeInMegabytes?: number;
  messageCount?: number;
  requiresDuplicateDetection?: boolean;
  requiresSession?: boolean;
  sizeInBytes?: number;
  status?: EntityStatus;
  supportOrdering?: boolean;
  updatedAt?: string;
}

/** Description of a queue resource. */
export interface QueueResource extends ResourceBase {
  properties?: QueueProperties;
}

/** Parameters supplied to create or update a queue. */
export interface QueueCreateOrUpdateParameters {
  location: string;
  name?: string;
  properties?: QueueProperties;
}

/** The response of the list queues operation. */
export interface QueueListResult {
  nextLink?: string;
  value?: QueueResource[];
}

/** Properties of a topic. */
export interface TopicProperties {
  accessedAt?: string;
  autoDeleteOnIdle?: string;
  countDetails?: MessageCountDetails;
  createdAt?: string;
  defaultMessageTimeToLive?: string;
  duplicateDetectionHistoryTimeWindow?: string;
  enableBatchedOperations?: boolean;
  enableExpress?: boolean;
  enablePartitioning?: boolean;
  entityAvailabilityStatus?: EntityAvailabilityStatus;
  filteringMessagesBeforePublishing?: boolean;
  isAnonymousAccessible?: boolean;
  isExpress?: boolean;
  maxSizeInMegabytes?: number;
  requiresDuplicateDetection?: boolean;
  sizeInBytes?: number;
  status?: EntityStatus;
  subscriptionCount?: number;
  supportOrdering?: boolean;
  updatedAt?: string;
}

/** Description of a topic resource. */
export interface TopicResource extends ResourceBase {
  properties?: TopicProperties;
}

/** Parameters supplied to create or update a topic. */
export interface TopicCreateOrUpdateParameters {
  location: string;
  name?: string;
  properties?: TopicProperties;
}

/** The response of the list topics operation. */
export interface TopicListResult {
  nextLink?: string;
  value?: TopicResource[];
}

/** Properties of a subscription. */
export interface SubscriptionProperties {
  accessedAt?: string;
  autoDeleteOnIdle?: string;
  countDetails?: MessageCountDetails;
  createdAt?: string;
  deadLetteringOnFilterEvaluationExceptions?: boolean;
  deadLetteringOnMessageExpiration?: boolean;
  defaultMessageTimeToLive?: string;
  enableBatchedOperations?: boolean;
  entityAvailabilityStatus?: EntityAvailabilityStatus;
  isReadOnly?: boolean;
  lockDuration?: string;
  maxDeliveryCount?: number;
  messageCount?: number;
  requiresSession?: boolean;
  status?: EntityStatus;
  updatedAt?: string;
}

/** Description of a subscription resource. */
export interface SubscriptionResource extends ResourceBase {
  properties?: SubscriptionProperties;
}

/** Parameters supplied to create or update a subscription. */
export interface SubscriptionCreateOrUpdateParameters {
  location: string;
  properties?: SubscriptionProperties;
  type?: string;
}

/** The response of the list subscriptions operation. */
export interface SubscriptionListResult {
  nextLink?: string;
  value?: SubscriptionResource[];
}

/** Properties of a shared access authorization rule. */
export interface SharedAccessAuthorizationRuleProperties {
  claimType?: string;
  claimValue?: string;
  createdTime?: string;
  keyName?: string;
  modifiedTime?: string;
  primaryKey?: string;
  rights: AccessRights[];
  secondaryKey?: string;
}

/** Read-only authorization rule properties. */
export interface SharedAccessAuthorizationRuleGetProperties {
  rights: AccessRights[];
}

/** Description of an authorization rule resource. */
export interface SharedAccessAuthorizationRuleResource extends ResourceBase {
  properties?: SharedAccessAuthorizationRuleProperties;
}

/** Description of an authorization rule resource (read view). */
export interface SharedAccessAuthorizationRuleGetResource extends ResourceBase {
  properties?: SharedAccessAuthorizationRuleGetProperties;
}

/** Parameters supplied to create or update an authorization rule. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters {
  location?: string;
  name?: string;
  properties?: SharedAccessAuthorizationRuleProperties;
}

/** The response of the list authorization rules operation. */
export interface SharedAccessAuthorizationRuleListResult {
  nextLink?: string;
  value?: SharedAccessAuthorizationRuleResource[];
}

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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function encodeSegment(value: string, label: string): string {
  return sanitizePathSegment(value, label);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, secret?: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactSecret(text, secret));
    }
    return redactSecret(text, secret);
  }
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

  // ---- path builders -------------------------------------------------------

  private namespacePath(p: NamespaceParams): string {
    return (
      `/subscriptions/${encodeSegment(p.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(p.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.ServiceBus/namespaces/${encodeSegment(p.namespaceName, "namespaceName")}`
    );
  }

  private queuePath(p: QueueParams): string {
    return `${this.namespacePath(p)}/queues/${encodeSegment(p.queueName, "queueName")}`;
  }

  private topicPath(p: TopicParams): string {
    return `${this.namespacePath(p)}/topics/${encodeSegment(p.topicName, "topicName")}`;
  }

  private subscriptionPath(p: TopicSubscriptionParams): string {
    return `${this.topicPath(p)}/subscriptions/${encodeSegment(p.subscriptionName, "subscriptionName")}`;
  }

  private ruleSuffix(p: { authorizationRuleName: string }): string {
    return `/authorizationRules/${encodeSegment(p.authorizationRuleName, "authorizationRuleName")}`;
  }

  // ---- operations ----------------------------------------------------------

  /** `GET /providers/Microsoft.ServiceBus/operations` — list available ServiceBus REST API operations. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ServiceBus/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../CheckNameAvailability` — check the given namespace name availability. */
  async namespacesCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ServiceBus/CheckNameAvailability",
      { "api-version": params.apiVersion ?? this.apiVersion },
      { name: params.name },
      options
    );
  }

  /** `POST .../CheckNameSpaceAvailability` — check the given namespace name availability. */
  async namespacesCheckNameSpaceAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ServiceBus/CheckNameSpaceAvailability",
      { "api-version": params.apiVersion ?? this.apiVersion },
      { name: params.name },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces` — list all namespaces in a subscription. */
  async namespacesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ServiceBus/namespaces",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces` — list namespaces in a resource group. */
  async namespacesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
        "/providers/Microsoft.ServiceBus/namespaces",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}` — delete a namespace and all associated resources. */
  async namespacesDelete(params: NamespaceParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.namespacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}` — get a namespace description. */
  async namespacesGet(params: NamespaceParams, options: RequestOptions = {}): Promise<NamespaceResource> {
    return this.request<NamespaceResource>(
      "GET",
      this.namespacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../namespaces/{namespaceName}` — update a namespace. */
  async namespacesUpdate(
    params: NamespaceParams,
    body: NamespaceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>(
      "PATCH",
      this.namespacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}` — create or update a namespace. */
  async namespacesCreateOrUpdate(
    params: NamespaceParams,
    body: NamespaceCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>(
      "PUT",
      this.namespacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` — list namespace authorization rules. */
  async namespacesListAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${this.namespacePath(params)}/AuthorizationRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules` — list namespace authorization rules. */
  async namespacesListPostAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "POST",
      `${this.namespacePath(params)}/AuthorizationRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  async namespacesDeleteAuthorizationRule(
    params: NamespaceRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${this.namespacePath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  async namespacesGetAuthorizationRule(
    params: NamespaceRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleGetResource> {
    return this.request<SharedAccessAuthorizationRuleGetResource>(
      "GET",
      `${this.namespacePath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  async namespacesPostAuthorizationRule(
    params: NamespaceRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "POST",
      `${this.namespacePath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  async namespacesCreateOrUpdateAuthorizationRule(
    params: NamespaceRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      `${this.namespacePath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/eventhubs/{eventhubName}/authorizationRules`. */
  async eventHubListAuthorizationRules(
    params: EventHubParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${this.namespacePath(params)}/eventhubs/${encodeSegment(params.eventhubName, "eventhubName")}` +
        "/authorizationRules",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../eventhubs/{eventhubName}/authorizationRules/{authorizationRuleName}`. */
  async eventHubGetAuthorizationRule(
    params: EventHubRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "GET",
      `${this.namespacePath(params)}/eventhubs/${encodeSegment(params.eventhubName, "eventhubName")}` +
        this.ruleSuffix(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/messagingplan` — get the messaging plan of a namespace. */
  async messagingPlanGet(params: NamespaceParams, options: RequestOptions = {}): Promise<MessagingPlan> {
    return this.request<MessagingPlan>(
      "GET",
      `${this.namespacePath(params)}/messagingplan`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/messagingplan` — create or update the messaging plan. */
  async messagingPlanCreateOrUpdate(
    params: NamespaceParams,
    body: MessagingPlan,
    options: RequestOptions = {}
  ): Promise<MessagingPlan> {
    return this.request<MessagingPlan>(
      "PUT",
      `${this.namespacePath(params)}/messagingplan`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/queues` — list queues within a namespace. */
  async queuesListAll(params: NamespaceParams, options: RequestOptions = {}): Promise<QueueListResult> {
    return this.request<QueueListResult>(
      "GET",
      `${this.namespacePath(params)}/queues`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../queues/{queueName}` — delete a queue. */
  async queuesDelete(params: QueueParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.queuePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../queues/{queueName}` — get a queue description. */
  async queuesGet(params: QueueParams, options: RequestOptions = {}): Promise<QueueResource> {
    return this.request<QueueResource>(
      "GET",
      this.queuePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../queues/{queueName}` — create or update a queue. */
  async queuesCreateOrUpdate(
    params: QueueParams,
    body: QueueCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<QueueResource> {
    return this.request<QueueResource>(
      "PUT",
      this.queuePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../queues/{queueName}/authorizationRules` — list queue authorization rules. */
  async queuesListAuthorizationRules(
    params: QueueParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${this.queuePath(params)}/authorizationRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async queuesDeleteAuthorizationRule(params: QueueRuleParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${this.queuePath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async queuesGetAuthorizationRule(
    params: QueueRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleGetResource> {
    return this.request<SharedAccessAuthorizationRuleGetResource>(
      "GET",
      `${this.queuePath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async queuesPostAuthorizationRule(
    params: QueueRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "POST",
      `${this.queuePath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async queuesCreateOrUpdateAuthorizationRule(
    params: QueueRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      `${this.queuePath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/topics` — list topics in a namespace. */
  async topicsListAll(params: NamespaceParams, options: RequestOptions = {}): Promise<TopicListResult> {
    return this.request<TopicListResult>(
      "GET",
      `${this.namespacePath(params)}/topics`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../topics/{topicName}` — delete a topic. */
  async topicsDelete(params: TopicParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.topicPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../topics/{topicName}` — get a topic description. */
  async topicsGet(params: TopicParams, options: RequestOptions = {}): Promise<TopicResource> {
    return this.request<TopicResource>(
      "GET",
      this.topicPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../topics/{topicName}` — create or update a topic. */
  async topicsCreateOrUpdate(
    params: TopicParams,
    body: TopicCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<TopicResource> {
    return this.request<TopicResource>(
      "PUT",
      this.topicPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../topics/{topicName}/authorizationRules` — list topic authorization rules. */
  async topicsListAuthorizationRules(
    params: TopicParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${this.topicPath(params)}/authorizationRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async topicsDeleteAuthorizationRule(params: TopicRuleParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${this.topicPath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async topicsGetAuthorizationRule(
    params: TopicRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleGetResource> {
    return this.request<SharedAccessAuthorizationRuleGetResource>(
      "GET",
      `${this.topicPath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async topicsPostAuthorizationRule(
    params: TopicRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "POST",
      `${this.topicPath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async topicsCreateOrUpdateAuthorizationRule(
    params: TopicRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      `${this.topicPath(params)}${this.ruleSuffix(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../topics/{topicName}/subscriptions` — list subscriptions of a topic. */
  async subscriptionsListAll(params: TopicParams, options: RequestOptions = {}): Promise<SubscriptionListResult> {
    return this.request<SubscriptionListResult>(
      "GET",
      `${this.topicPath(params)}/subscriptions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../subscriptions/{subscriptionName}` — delete a subscription. */
  async subscriptionsDelete(params: TopicSubscriptionParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.subscriptionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../subscriptions/{subscriptionName}` — get a subscription description. */
  async subscriptionsGet(
    params: TopicSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionResource> {
    return this.request<SubscriptionResource>(
      "GET",
      this.subscriptionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../subscriptions/{subscriptionName}` — create or update a subscription. */
  async subscriptionsCreateOrUpdate(
    params: TopicSubscriptionParams,
    body: SubscriptionCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SubscriptionResource> {
    return this.request<SubscriptionResource>(
      "PUT",
      this.subscriptionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  // ---- transport -----------------------------------------------------------

  private safeMessage(error: unknown): string {
    const raw = error instanceof Error ? error.message : "Request failed";
    return redactSecret(raw, this.accessToken);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafeJson(body);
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
        const parsed = parseBody(text, response.ok, this.accessToken);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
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

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After") ?? "0";
    const seconds = Number(raw);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ServiceBusClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceBusClient {
  return new ServiceBusClient(options);
}
