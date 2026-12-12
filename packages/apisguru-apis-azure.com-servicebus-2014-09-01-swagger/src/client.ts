/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus Resource Provider
 * (`apisguru-apis-azure.com-servicebus-2014-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The request engine, route table, hardening guards and schema helpers live in
 * `@factory/core`; this file declares only the Service Bus vocabulary, its
 * route table and the typed surface generated from that table.
 */

import {
  rpKitAssertSafeBaseUrl,
  rpKitAssertSafePath,
  rpKitBuildUrl,
  rpKitEndpoints,
  rpKitFillPath,
  rpKitOperationMap,
  rpKitRequest,
  rpKitSanitizeQueryKey,
  rpKitSanitizeQueryValue,
  type RpKitEndpoint,
  type RpKitQueryValue,
} from "@factory/core";
import type { FetchLike } from "./fetch";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type { FetchLike };

/** Error thrown for non-2xx responses or malformed payloads. */
export { RpKitApiError as ApiError } from "@factory/core";

/** One OpenAPI operation exposed by this SDK. */
export type EndpointSpec = RpKitEndpoint;

/** Value accepted as a query-string parameter. */
export type QueryValue = RpKitQueryValue;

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2014-09-01";
const NS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}";
const RULES = `${NS}/AuthorizationRules/{authorizationRuleName}`;
const QUEUE = `${NS}/queues/{queueName}`;
const TOPIC = `${NS}/topics/{topicName}`;
const SUB = `${TOPIC}/subscriptions/{subscriptionName}`;

/** Every OpenAPI operation as `<METHOD> <path> <operationId>`. */
const ROUTES = [
  "GET /providers/Microsoft.ServiceBus/operations Operations_List",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameAvailability Namespaces_CheckNameAvailability",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameSpaceAvailability Namespaces_CheckNameSpaceAvailability",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces Namespaces_ListBySubscription",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces Namespaces_ListByResourceGroup",
  `DELETE ${NS} Namespaces_Delete`,
  `GET ${NS} Namespaces_Get`,
  `PATCH ${NS} Namespaces_Update`,
  `PUT ${NS} Namespaces_CreateOrUpdate`,
  `GET ${NS}/AuthorizationRules Namespaces_ListAuthorizationRules`,
  `POST ${NS}/AuthorizationRules Namespaces_ListPostAuthorizationRules`,
  `DELETE ${RULES} Namespaces_DeleteAuthorizationRule`,
  `GET ${RULES} Namespaces_GetAuthorizationRule`,
  `POST ${RULES} Namespaces_PostAuthorizationRule`,
  `PUT ${RULES} Namespaces_CreateOrUpdateAuthorizationRule`,
  `GET ${NS}/eventhubs/{eventhubName}/authorizationRules EventHub_ListAuthorizationRules`,
  `GET ${NS}/eventhubs/{eventhubName}/authorizationRules/{authorizationRuleName} EventHub_GetAuthorizationRule`,
  `GET ${NS}/messagingplan MessagingPlan_Get`,
  `PUT ${NS}/messagingplan MessagingPlan_CreateOrUpdate`,
  `GET ${NS}/queues Queues_ListAll`,
  `DELETE ${QUEUE} Queues_Delete`,
  `GET ${QUEUE} Queues_Get`,
  `PUT ${QUEUE} Queues_CreateOrUpdate`,
  `GET ${QUEUE}/authorizationRules Queues_ListAuthorizationRules`,
  `DELETE ${QUEUE}/authorizationRules/{authorizationRuleName} Queues_DeleteAuthorizationRule`,
  `GET ${QUEUE}/authorizationRules/{authorizationRuleName} Queues_GetAuthorizationRule`,
  `POST ${QUEUE}/authorizationRules/{authorizationRuleName} Queues_PostAuthorizationRule`,
  `PUT ${QUEUE}/authorizationRules/{authorizationRuleName} Queues_CreateOrUpdateAuthorizationRule`,
  `GET ${NS}/topics Topics_ListAll`,
  `DELETE ${TOPIC} Topics_Delete`,
  `GET ${TOPIC} Topics_Get`,
  `PUT ${TOPIC} Topics_CreateOrUpdate`,
  `GET ${TOPIC}/authorizationRules Topics_ListAuthorizationRules`,
  `DELETE ${TOPIC}/authorizationRules/{authorizationRuleName} Topics_DeleteAuthorizationRule`,
  `GET ${TOPIC}/authorizationRules/{authorizationRuleName} Topics_GetAuthorizationRule`,
  `POST ${TOPIC}/authorizationRules/{authorizationRuleName} Topics_PostAuthorizationRule`,
  `PUT ${TOPIC}/authorizationRules/{authorizationRuleName} Topics_CreateOrUpdateAuthorizationRule`,
  `GET ${TOPIC}/subscriptions Subscriptions_ListAll`,
  `DELETE ${SUB} Subscriptions_Delete`,
  `GET ${SUB} Subscriptions_Get`,
  `PUT ${SUB} Subscriptions_CreateOrUpdate`,
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = rpKitEndpoints(ROUTES);

const OPERATIONS: ReadonlyMap<string, EndpointSpec> = rpKitOperationMap(SDK_ENDPOINTS);

/** Return type of every generated method, keyed by camelCase method name. */
interface OperationResults {
  operationsList: OperationListResult;
  namespacesCheckNameAvailability: CheckNameAvailabilityResult;
  namespacesCheckNameSpaceAvailability: CheckNameAvailabilityResult;
  namespacesListBySubscription: NamespaceListResult;
  namespacesListByResourceGroup: NamespaceListResult;
  namespacesDelete: void;
  namespacesGet: NamespaceResource;
  namespacesUpdate: NamespaceResource;
  namespacesCreateOrUpdate: NamespaceResource;
  namespacesListAuthorizationRules: SharedAccessAuthorizationRuleListResult;
  namespacesListPostAuthorizationRules: SharedAccessAuthorizationRuleListResult;
  namespacesDeleteAuthorizationRule: void;
  namespacesGetAuthorizationRule: SharedAccessAuthorizationRuleGetResource;
  namespacesPostAuthorizationRule: SharedAccessAuthorizationRuleResource;
  namespacesCreateOrUpdateAuthorizationRule: SharedAccessAuthorizationRuleResource;
  eventHubListAuthorizationRules: SharedAccessAuthorizationRuleListResult;
  eventHubGetAuthorizationRule: SharedAccessAuthorizationRuleResource;
  messagingPlanGet: MessagingPlan;
  messagingPlanCreateOrUpdate: MessagingPlan;
  queuesListAll: QueueListResult;
  queuesDelete: void;
  queuesGet: QueueResource;
  queuesCreateOrUpdate: QueueResource;
  queuesListAuthorizationRules: SharedAccessAuthorizationRuleListResult;
  queuesDeleteAuthorizationRule: void;
  queuesGetAuthorizationRule: SharedAccessAuthorizationRuleGetResource;
  queuesPostAuthorizationRule: SharedAccessAuthorizationRuleResource;
  queuesCreateOrUpdateAuthorizationRule: SharedAccessAuthorizationRuleResource;
  topicsListAll: TopicListResult;
  topicsDelete: void;
  topicsGet: TopicResource;
  topicsCreateOrUpdate: TopicResource;
  topicsListAuthorizationRules: SharedAccessAuthorizationRuleListResult;
  topicsDeleteAuthorizationRule: void;
  topicsGetAuthorizationRule: SharedAccessAuthorizationRuleGetResource;
  topicsPostAuthorizationRule: SharedAccessAuthorizationRuleResource;
  topicsCreateOrUpdateAuthorizationRule: SharedAccessAuthorizationRuleResource;
  subscriptionsListAll: SubscriptionListResult;
  subscriptionsDelete: void;
  subscriptionsGet: SubscriptionResource;
  subscriptionsCreateOrUpdate: SubscriptionResource;
}

/** Typed surface generated from the route table (declaration only, erased at runtime). */
export type ServiceBusClientMethods = {
  [K in keyof OperationResults]: (
    params?: Record<string, unknown>,
    bodyOrOptions?: RequestOptions | JsonObject
  ) => Promise<OperationResults[K]>;
};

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
    const parsed = rpKitAssertSafeBaseUrl(rawBase);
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
    const url = rpKitBuildUrl(this.baseUrl, this.origin, rpKitAssertSafePath(path));
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(rpKitSanitizeQueryKey(key), rpKitSanitizeQueryValue(String(value)));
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
      rpKitFillPath(endpoint.path, params),
      { "api-version": apiVersion },
      body,
      options ?? {}
    );
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    return rpKitRequest({
      url: this.buildUrl(path, query),
      method,
      path,
      body,
      headers: this.headers,
      accessToken: this.accessToken,
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetchFn: this.fetchFn,
      signal: options.signal,
    });
  }
}

/** Typed methods installed at runtime from the route table. */
export interface ServiceBusClient extends ServiceBusClientMethods {}

/** Convenience factory mirroring `new ServiceBusClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceBusClient {
  return new ServiceBusClient(options);
}
