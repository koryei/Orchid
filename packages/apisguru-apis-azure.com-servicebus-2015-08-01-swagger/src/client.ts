/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus management API
 * (`apisguru-apis-azure.com-servicebus-2015-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROOT = "/providers/Microsoft.ServiceBus";
const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus";
const NS = `${RG}/namespaces/{namespaceName}`;
const NS_RULES = `${NS}/AuthorizationRules`;
const NS_RULE = `${NS_RULES}/{authorizationRuleName}`;
const QUEUES = `${NS}/queues`;
const QUEUE = `${QUEUES}/{queueName}`;
const QUEUE_RULES = `${QUEUE}/authorizationRules`;
const QUEUE_RULE = `${QUEUE_RULES}/{authorizationRuleName}`;
const TOPICS = `${NS}/topics`;
const TOPIC = `${TOPICS}/{topicName}`;
const TOPIC_RULES = `${TOPIC}/authorizationRules`;
const TOPIC_RULE = `${TOPIC_RULES}/{authorizationRuleName}`;
const SUBSCRIPTIONS = `${TOPIC}/subscriptions`;
const SUBSCRIPTION = `${SUBSCRIPTIONS}/{subscriptionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${ROOT}/operations`, operationId: "Operations_List" },
  { method: "POST", path: `${SUB}/CheckNameAvailability`, operationId: "Namespaces_CheckNameAvailability" },
  { method: "GET", path: `${SUB}/namespaces`, operationId: "Namespaces_ListBySubscription" },
  { method: "GET", path: `${RG}/namespaces`, operationId: "Namespaces_ListByResourceGroup" },
  { method: "DELETE", path: NS, operationId: "Namespaces_Delete" },
  { method: "GET", path: NS, operationId: "Namespaces_Get" },
  { method: "PATCH", path: NS, operationId: "Namespaces_Update" },
  { method: "PUT", path: NS, operationId: "Namespaces_CreateOrUpdate" },
  { method: "GET", path: NS_RULES, operationId: "Namespaces_ListAuthorizationRules" },
  { method: "DELETE", path: NS_RULE, operationId: "Namespaces_DeleteAuthorizationRule" },
  { method: "GET", path: NS_RULE, operationId: "Namespaces_GetAuthorizationRule" },
  { method: "PUT", path: NS_RULE, operationId: "Namespaces_CreateOrUpdateAuthorizationRule" },
  { method: "POST", path: `${NS_RULE}/listKeys`, operationId: "Namespaces_ListKeys" },
  { method: "POST", path: `${NS_RULE}/regenerateKeys`, operationId: "Namespaces_RegenerateKeys" },
  { method: "GET", path: QUEUES, operationId: "Queues_ListAll" },
  { method: "DELETE", path: QUEUE, operationId: "Queues_Delete" },
  { method: "GET", path: QUEUE, operationId: "Queues_Get" },
  { method: "PUT", path: QUEUE, operationId: "Queues_CreateOrUpdate" },
  { method: "GET", path: QUEUE_RULES, operationId: "Queues_ListAuthorizationRules" },
  { method: "DELETE", path: QUEUE_RULE, operationId: "Queues_DeleteAuthorizationRule" },
  { method: "GET", path: QUEUE_RULE, operationId: "Queues_GetAuthorizationRule" },
  { method: "POST", path: QUEUE_RULE, operationId: "Queues_PostAuthorizationRule" },
  { method: "PUT", path: QUEUE_RULE, operationId: "Queues_CreateOrUpdateAuthorizationRule" },
  { method: "POST", path: `${QUEUE_RULE}/ListKeys`, operationId: "Queues_ListKeys" },
  { method: "POST", path: `${QUEUE_RULE}/regenerateKeys`, operationId: "Queues_RegenerateKeys" },
  { method: "GET", path: TOPICS, operationId: "Topics_ListAll" },
  { method: "DELETE", path: TOPIC, operationId: "Topics_Delete" },
  { method: "GET", path: TOPIC, operationId: "Topics_Get" },
  { method: "PUT", path: TOPIC, operationId: "Topics_CreateOrUpdate" },
  { method: "GET", path: TOPIC_RULES, operationId: "Topics_ListAuthorizationRules" },
  { method: "DELETE", path: TOPIC_RULE, operationId: "Topics_DeleteAuthorizationRule" },
  { method: "GET", path: TOPIC_RULE, operationId: "Topics_GetAuthorizationRule" },
  { method: "POST", path: TOPIC_RULE, operationId: "Topics_PostAuthorizationRule" },
  { method: "PUT", path: TOPIC_RULE, operationId: "Topics_CreateOrUpdateAuthorizationRule" },
  { method: "POST", path: `${TOPIC_RULE}/ListKeys`, operationId: "Topics_ListKeys" },
  { method: "POST", path: `${TOPIC_RULE}/regenerateKeys`, operationId: "Topics_RegenerateKeys" },
  { method: "GET", path: SUBSCRIPTIONS, operationId: "Subscriptions_ListAll" },
  { method: "DELETE", path: SUBSCRIPTION, operationId: "Subscriptions_Delete" },
  { method: "GET", path: SUBSCRIPTION, operationId: "Subscriptions_Get" },
  { method: "PUT", path: SUBSCRIPTION, operationId: "Subscriptions_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Entity status of a Service Bus entity. */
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

/** Availability status of a Service Bus entity. */
export type EntityAvailabilityStatus = "Available" | "Limited" | "Renaming" | "Restoring" | "Unknown";

/** Rights associated with a shared access authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** Key that needs to be regenerated. */
export type PolicyKey = "PrimaryKey" | "SecondaryKey";

/** Common Azure resource envelope. */
export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
}

/** SKU of a namespace. */
export interface Sku {
  capacity?: number;
  name?: "Basic" | "Standard" | "Premium";
  tier: "Basic" | "Standard" | "Premium";
}

/** Message count details of a Service Bus entity. */
export interface MessageCountDetails {
  activeMessageCount?: number;
  deadLetterMessageCount?: number;
  scheduledMessageCount?: number;
  transferDeadLetterMessageCount?: number;
  transferMessageCount?: number;
}

/** Namespace properties. */
export interface NamespaceProperties {
  createACSNamespace?: boolean;
  createdAt?: string;
  enabled?: boolean;
  provisioningState?: string;
  serviceBusEndpoint?: string;
  status?: string;
  updatedAt?: string;
}

/** Namespace resource description. */
export interface NamespaceResource extends Resource {
  properties?: NamespaceProperties;
  sku?: Sku;
}

/** Payload accepted by the namespace create-or-update operation. */
export interface NamespaceCreateOrUpdateParameters {
  location: string;
  properties?: NamespaceProperties;
  sku?: Sku;
  tags?: Record<string, string>;
}

/** Payload accepted by the namespace patch operation. */
export interface NamespaceUpdateParameters {
  sku?: Sku;
  tags?: Record<string, string>;
}

/** Properties shared by queues, topics and subscriptions. */
export interface EntityProperties {
  accessedAt?: string;
  autoDeleteOnIdle?: string;
  countDetails?: MessageCountDetails;
  createdAt?: string;
  deadLetteringOnFilterEvaluationExceptions?: boolean;
  deadLetteringOnMessageExpiration?: boolean;
  defaultMessageTimeToLive?: string;
  duplicateDetectionHistoryTimeWindow?: string;
  enableBatchedOperations?: boolean;
  enableExpress?: boolean;
  enablePartitioning?: boolean;
  entityAvailabilityStatus?: EntityAvailabilityStatus;
  filteringMessagesBeforePublishing?: boolean;
  isAnonymousAccessible?: boolean;
  isExpress?: boolean;
  isReadOnly?: boolean;
  lockDuration?: string;
  maxDeliveryCount?: number;
  maxSizeInMegabytes?: number;
  messageCount?: number;
  requiresDuplicateDetection?: boolean;
  requiresSession?: boolean;
  sizeInBytes?: number;
  status?: EntityStatus;
  subscriptionCount?: number;
  supportOrdering?: boolean;
  updatedAt?: string;
}

/** Queue properties. */
export type QueueProperties = EntityProperties;

/** Topic properties. */
export type TopicProperties = EntityProperties;

/** Subscription properties. */
export type SubscriptionProperties = EntityProperties;

/** Queue resource description. */
export interface QueueResource extends Resource {
  properties?: QueueProperties;
}

/** Topic resource description. */
export interface TopicResource extends Resource {
  properties?: TopicProperties;
}

/** Subscription resource description. */
export interface SubscriptionResource extends Resource {
  properties?: SubscriptionProperties;
}

/** Payload accepted by the queue create-or-update operation. */
export interface QueueCreateOrUpdateParameters {
  location: string;
  name?: string;
  properties?: QueueProperties;
}

/** Payload accepted by the topic create-or-update operation. */
export interface TopicCreateOrUpdateParameters {
  location: string;
  name?: string;
  properties?: TopicProperties;
}

/** Payload accepted by the subscription create-or-update operation. */
export interface SubscriptionCreateOrUpdateParameters {
  location: string;
  properties?: SubscriptionProperties;
  type?: string;
}

/** Rights of a shared access authorization rule. */
export interface SharedAccessAuthorizationRuleProperties {
  rights: AccessRights[];
}

/** Authorization rule resource description. */
export interface SharedAccessAuthorizationRuleResource extends Resource {
  properties?: SharedAccessAuthorizationRuleProperties;
}

/** Payload accepted by the authorization rule create-or-update operations. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters {
  location?: string;
  name?: string;
  properties?: SharedAccessAuthorizationRuleProperties;
}

/** Payload accepted by the regenerate-keys operations. */
export interface RegenerateKeysParameters {
  Policykey?: PolicyKey;
}

/** Namespace or entity connection string bundle. */
export interface ResourceListKeys {
  keyName?: string;
  primaryConnectionString?: string;
  primaryKey?: string;
  secondaryConnectionString?: string;
  secondaryKey?: string;
}

/** A single Service Bus REST API operation. */
export interface Operation {
  display?: {
    operation?: string;
    provider?: string;
    resource?: string;
  };
  name?: string;
}

/** Result of the operations listing. */
export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

/** Result of the namespace listing. */
export interface NamespaceListResult {
  nextLink?: string;
  value?: NamespaceResource[];
}

/** Result of the queue listing. */
export interface QueueListResult {
  nextLink?: string;
  value?: QueueResource[];
}

/** Result of the topic listing. */
export interface TopicListResult {
  nextLink?: string;
  value?: TopicResource[];
}

/** Result of the subscription listing. */
export interface SubscriptionListResult {
  nextLink?: string;
  value?: SubscriptionResource[];
}

/** Result of the authorization rule listing. */
export interface SharedAccessAuthorizationRuleListResult {
  nextLink?: string;
  value?: SharedAccessAuthorizationRuleResource[];
}

/** Payload accepted by the name-availability check. */
export interface CheckNameAvailability {
  name: string;
}

/** Result of the name-availability check. */
export interface CheckNameAvailabilityResult {
  message?: string;
  nameAvailable?: boolean;
  reason?: string;
}

/** Subscription-only scope. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Resource group scope. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Namespace scope. */
export interface NamespaceParams extends ResourceGroupScope {
  namespaceName: string;
}

/** Namespace authorization rule scope. */
export interface NamespaceRuleParams extends NamespaceParams {
  authorizationRuleName: string;
}

/** Queue scope. */
export interface QueueParams extends NamespaceParams {
  queueName: string;
}

/** Queue authorization rule scope. */
export interface QueueRuleParams extends QueueParams {
  authorizationRuleName: string;
}

/** Topic scope. */
export interface TopicParams extends NamespaceParams {
  topicName: string;
}

/** Topic authorization rule scope. */
export interface TopicRuleParams extends TopicParams {
  authorizationRuleName: string;
}

/** Subscription scope of a topic subscription. */
export interface SubscriptionParams extends TopicParams {
  subscriptionName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Fallback subscription id used when a call omits it. */
  subscriptionId?: string;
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2015-08-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Service Bus management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const queues = await client.listQueues({ subscriptionId, resourceGroupName, namespaceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value =
        key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ServiceBus/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("GET", `${ROOT}/operations`, {}, undefined, options);
  }

  /** `POST .../CheckNameAvailability` — check namespace name availability. */
  async checkNameAvailability(
    params: SubscriptionScope,
    body: CheckNameAvailability,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.call<CheckNameAvailabilityResult>(
      "POST",
      `${SUB}/CheckNameAvailability`,
      { subscriptionId: params.subscriptionId },
      body,
      options
    );
  }

  /** `GET .../providers/Microsoft.ServiceBus/namespaces` — namespaces of a subscription. */
  async listNamespacesBySubscription(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.call<NamespaceListResult>(
      "GET",
      `${SUB}/namespaces`,
      { subscriptionId: params.subscriptionId },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../namespaces` — namespaces of a resource group. */
  async listNamespacesByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.call<NamespaceListResult>(
      "GET",
      `${RG}/namespaces`,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}` — delete a namespace. */
  async deleteNamespace(params: NamespaceParams, options: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", NS, this.nsPath(params), undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}` — get a namespace. */
  async getNamespace(params: NamespaceParams, options: RequestOptions = {}): Promise<NamespaceResource> {
    return this.call<NamespaceResource>("GET", NS, this.nsPath(params), undefined, options);
  }

  /** `PATCH .../namespaces/{namespaceName}` — update a namespace. */
  async updateNamespace(
    params: NamespaceParams,
    body: NamespaceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.call<NamespaceResource>("PATCH", NS, this.nsPath(params), body, options);
  }

  /** `PUT .../namespaces/{namespaceName}` — create or update a namespace. */
  async createOrUpdateNamespace(
    params: NamespaceParams,
    body: NamespaceCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.call<NamespaceResource>("PUT", NS, this.nsPath(params), body, options);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` — list namespace rules. */
  async listNamespaceAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.call<SharedAccessAuthorizationRuleListResult>(
      "GET",
      NS_RULES,
      this.nsPath(params),
      undefined,
      options
    );
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` — delete a namespace rule. */
  async deleteNamespaceAuthorizationRule(params: NamespaceRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", NS_RULE, this.nsRulePath(params), undefined, options);
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` — get a namespace rule. */
  async getNamespaceAuthorizationRule(
    params: NamespaceRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>(
      "GET",
      NS_RULE,
      this.nsRulePath(params),
      undefined,
      options
    );
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` — create or update a namespace rule. */
  async createOrUpdateNamespaceAuthorizationRule(
    params: NamespaceRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>(
      "PUT",
      NS_RULE,
      this.nsRulePath(params),
      body,
      options
    );
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/listKeys` — namespace keys. */
  async listNamespaceKeys(params: NamespaceRuleParams, options: RequestOptions = {}): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>("POST", `${NS_RULE}/listKeys`, this.nsRulePath(params), undefined, options);
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/regenerateKeys` — regenerate namespace keys. */
  async regenerateNamespaceKeys(
    params: NamespaceRuleParams,
    body: RegenerateKeysParameters,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>(
      "POST",
      `${NS_RULE}/regenerateKeys`,
      this.nsRulePath(params),
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/queues` — list queues. */
  async listQueues(params: NamespaceParams, options: RequestOptions = {}): Promise<QueueListResult> {
    return this.call<QueueListResult>("GET", QUEUES, this.nsPath(params), undefined, options);
  }

  /** `DELETE .../queues/{queueName}` — delete a queue. */
  async deleteQueue(params: QueueParams, options: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", QUEUE, this.queuePath(params), undefined, options);
  }

  /** `GET .../queues/{queueName}` — get a queue. */
  async getQueue(params: QueueParams, options: RequestOptions = {}): Promise<QueueResource> {
    return this.call<QueueResource>("GET", QUEUE, this.queuePath(params), undefined, options);
  }

  /** `PUT .../queues/{queueName}` — create or update a queue. */
  async createOrUpdateQueue(
    params: QueueParams,
    body: QueueCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<QueueResource> {
    return this.call<QueueResource>("PUT", QUEUE, this.queuePath(params), body, options);
  }

  /** `GET .../queues/{queueName}/authorizationRules` — list queue rules. */
  async listQueueAuthorizationRules(
    params: QueueParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.call<SharedAccessAuthorizationRuleListResult>(
      "GET",
      QUEUE_RULES,
      this.queuePath(params),
      undefined,
      options
    );
  }

  /** `DELETE .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async deleteQueueAuthorizationRule(params: QueueRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", QUEUE_RULE, this.queueRulePath(params), undefined, options);
  }

  /** `GET .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async getQueueAuthorizationRule(
    params: QueueRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>(
      "GET",
      QUEUE_RULE,
      this.queueRulePath(params),
      undefined,
      options
    );
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async postQueueAuthorizationRule(
    params: QueueRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>(
      "POST",
      QUEUE_RULE,
      this.queueRulePath(params),
      undefined,
      options
    );
  }

  /** `PUT .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async createOrUpdateQueueAuthorizationRule(
    params: QueueRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>(
      "PUT",
      QUEUE_RULE,
      this.queueRulePath(params),
      body,
      options
    );
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}/ListKeys`. */
  async listQueueKeys(params: QueueRuleParams, options: RequestOptions = {}): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>("POST", `${QUEUE_RULE}/ListKeys`, this.queueRulePath(params), undefined, options);
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async regenerateQueueKeys(
    params: QueueRuleParams,
    body: RegenerateKeysParameters,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>(
      "POST",
      `${QUEUE_RULE}/regenerateKeys`,
      this.queueRulePath(params),
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/topics` — list topics. */
  async listTopics(params: NamespaceParams, options: RequestOptions = {}): Promise<TopicListResult> {
    return this.call<TopicListResult>("GET", TOPICS, this.nsPath(params), undefined, options);
  }

  /** `DELETE .../topics/{topicName}` — delete a topic. */
  async deleteTopic(params: TopicParams, options: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", TOPIC, this.topicPath(params), undefined, options);
  }

  /** `GET .../topics/{topicName}` — get a topic. */
  async getTopic(params: TopicParams, options: RequestOptions = {}): Promise<TopicResource> {
    return this.call<TopicResource>("GET", TOPIC, this.topicPath(params), undefined, options);
  }

  /** `PUT .../topics/{topicName}` — create or update a topic. */
  async createOrUpdateTopic(
    params: TopicParams,
    body: TopicCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<TopicResource> {
    return this.call<TopicResource>("PUT", TOPIC, this.topicPath(params), body, options);
  }

  /** `GET .../topics/{topicName}/authorizationRules` — list topic rules. */
  async listTopicAuthorizationRules(
    params: TopicParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.call<SharedAccessAuthorizationRuleListResult>(
      "GET",
      TOPIC_RULES,
      this.topicPath(params),
      undefined,
      options
    );
  }

  /** `DELETE .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async deleteTopicAuthorizationRule(params: TopicRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", TOPIC_RULE, this.topicRulePath(params), undefined, options);
  }

  /** `GET .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async getTopicAuthorizationRule(
    params: TopicRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>(
      "GET",
      TOPIC_RULE,
      this.topicRulePath(params),
      undefined,
      options
    );
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async postTopicAuthorizationRule(
    params: TopicRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>(
      "POST",
      TOPIC_RULE,
      this.topicRulePath(params),
      undefined,
      options
    );
  }

  /** `PUT .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async createOrUpdateTopicAuthorizationRule(
    params: TopicRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>(
      "PUT",
      TOPIC_RULE,
      this.topicRulePath(params),
      body,
      options
    );
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}/ListKeys`. */
  async listTopicKeys(params: TopicRuleParams, options: RequestOptions = {}): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>("POST", `${TOPIC_RULE}/ListKeys`, this.topicRulePath(params), undefined, options);
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async regenerateTopicKeys(
    params: TopicRuleParams,
    body: RegenerateKeysParameters,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>(
      "POST",
      `${TOPIC_RULE}/regenerateKeys`,
      this.topicRulePath(params),
      body,
      options
    );
  }

  /** `GET .../topics/{topicName}/subscriptions` — list subscriptions. */
  async listSubscriptions(params: TopicParams, options: RequestOptions = {}): Promise<SubscriptionListResult> {
    return this.call<SubscriptionListResult>("GET", SUBSCRIPTIONS, this.topicPath(params), undefined, options);
  }

  /** `DELETE .../subscriptions/{subscriptionName}` — delete a subscription. */
  async deleteSubscription(params: SubscriptionParams, options: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", SUBSCRIPTION, this.subscriptionPath(params), undefined, options);
  }

  /** `GET .../subscriptions/{subscriptionName}` — get a subscription. */
  async getSubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionResource> {
    return this.call<SubscriptionResource>(
      "GET",
      SUBSCRIPTION,
      this.subscriptionPath(params),
      undefined,
      options
    );
  }

  /** `PUT .../subscriptions/{subscriptionName}` — create or update a subscription. */
  async createOrUpdateSubscription(
    params: SubscriptionParams,
    body: SubscriptionCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SubscriptionResource> {
    return this.call<SubscriptionResource>(
      "PUT",
      SUBSCRIPTION,
      this.subscriptionPath(params),
      body,
      options
    );
  }

  private nsPath(params: NamespaceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      namespaceName: params.namespaceName,
    };
  }

  private nsRulePath(params: NamespaceRuleParams): Record<string, PathValue> {
    return { ...this.nsPath(params), authorizationRuleName: params.authorizationRuleName };
  }

  private queuePath(params: QueueParams): Record<string, PathValue> {
    return { ...this.nsPath(params), queueName: params.queueName };
  }

  private queueRulePath(params: QueueRuleParams): Record<string, PathValue> {
    return { ...this.queuePath(params), authorizationRuleName: params.authorizationRuleName };
  }

  private topicPath(params: TopicParams): Record<string, PathValue> {
    return { ...this.nsPath(params), topicName: params.topicName };
  }

  private topicRulePath(params: TopicRuleParams): Record<string, PathValue> {
    return { ...this.topicPath(params), authorizationRuleName: params.authorizationRuleName };
  }

  private subscriptionPath(params: SubscriptionParams): Record<string, PathValue> {
    return { ...this.topicPath(params), subscriptionName: params.subscriptionName };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
