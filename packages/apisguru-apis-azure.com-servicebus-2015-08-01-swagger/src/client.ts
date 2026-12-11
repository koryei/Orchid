/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus management API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * One row of `ROWS` describes an operation; the client methods are generated
 * from that table on top of a single generic request function.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const M = "/providers/Microsoft.ServiceBus";
const Q = "/subscriptions/{subscriptionId}";
const G = "/resourceGroups/{resourceGroupName}";
const R = `${Q}${G}${M}`;
const S = `${Q}${M}`;
const N = `${R}/namespaces/{namespaceName}`;
const A = "/authorizationRules/{authorizationRuleName}";
const NR = `${N}/AuthorizationRules/{authorizationRuleName}`;
const QU = `${N}/queues`;
const QR = `${QU}/{queueName}`;
const QRn = `${QR}${A}`;
const TP = `${N}/topics`;
const TR = `${TP}/{topicName}`;
const TRn = `${TR}${A}`;
const SB = `${TR}/subscriptions`;
const SBn = `${SB}/{subscriptionName}`;

/**
 * `[method, path, operationId, client method, flag]` rows.
 *
 * Flag `1` marks an operation that sends a JSON body as its second argument,
 * flag `2` the parameter-less operations listing whose first argument is the
 * per-call options object.
 */
type Row = readonly [string, string, string, string, number?];

const ROWS: readonly Row[] = [
  ["GET", `${M}/operations`, "Operations_List", "listOperations", 2],
  ["POST", `${S}/CheckNameAvailability`, "Namespaces_CheckNameAvailability", "checkNameAvailability", 1],
  ["GET", `${S}/namespaces`, "Namespaces_ListBySubscription", "listNamespacesBySubscription"],
  ["GET", `${R}/namespaces`, "Namespaces_ListByResourceGroup", "listNamespacesByResourceGroup"],
  ["DELETE", N, "Namespaces_Delete", "deleteNamespace"],
  ["GET", N, "Namespaces_Get", "getNamespace"],
  ["PATCH", N, "Namespaces_Update", "updateNamespace", 1],
  ["PUT", N, "Namespaces_CreateOrUpdate", "createOrUpdateNamespace", 1],
  ["GET", `${N}/AuthorizationRules`, "Namespaces_ListAuthorizationRules", "listNamespaceAuthorizationRules"],
  ["DELETE", NR, "Namespaces_DeleteAuthorizationRule", "deleteNamespaceAuthorizationRule"],
  ["GET", NR, "Namespaces_GetAuthorizationRule", "getNamespaceAuthorizationRule"],
  ["PUT", NR, "Namespaces_CreateOrUpdateAuthorizationRule", "createOrUpdateNamespaceAuthorizationRule", 1],
  ["POST", `${NR}/listKeys`, "Namespaces_ListKeys", "listNamespaceKeys"],
  ["POST", `${NR}/regenerateKeys`, "Namespaces_RegenerateKeys", "regenerateNamespaceKeys", 1],
  ["GET", QU, "Queues_ListAll", "listQueues"],
  ["DELETE", QR, "Queues_Delete", "deleteQueue"],
  ["GET", QR, "Queues_Get", "getQueue"],
  ["PUT", QR, "Queues_CreateOrUpdate", "createOrUpdateQueue", 1],
  ["GET", `${QR}/authorizationRules`, "Queues_ListAuthorizationRules", "listQueueAuthorizationRules"],
  ["DELETE", QRn, "Queues_DeleteAuthorizationRule", "deleteQueueAuthorizationRule"],
  ["GET", QRn, "Queues_GetAuthorizationRule", "getQueueAuthorizationRule"],
  ["POST", QRn, "Queues_PostAuthorizationRule", "postQueueAuthorizationRule"],
  ["PUT", QRn, "Queues_CreateOrUpdateAuthorizationRule", "createOrUpdateQueueAuthorizationRule", 1],
  ["POST", `${QRn}/ListKeys`, "Queues_ListKeys", "listQueueKeys"],
  ["POST", `${QRn}/regenerateKeys`, "Queues_RegenerateKeys", "regenerateQueueKeys", 1],
  ["GET", TP, "Topics_ListAll", "listTopics"],
  ["DELETE", TR, "Topics_Delete", "deleteTopic"],
  ["GET", TR, "Topics_Get", "getTopic"],
  ["PUT", TR, "Topics_CreateOrUpdate", "createOrUpdateTopic", 1],
  ["GET", `${TR}/authorizationRules`, "Topics_ListAuthorizationRules", "listTopicAuthorizationRules"],
  ["DELETE", TRn, "Topics_DeleteAuthorizationRule", "deleteTopicAuthorizationRule"],
  ["GET", TRn, "Topics_GetAuthorizationRule", "getTopicAuthorizationRule"],
  ["POST", TRn, "Topics_PostAuthorizationRule", "postTopicAuthorizationRule"],
  ["PUT", TRn, "Topics_CreateOrUpdateAuthorizationRule", "createOrUpdateTopicAuthorizationRule", 1],
  ["POST", `${TRn}/ListKeys`, "Topics_ListKeys", "listTopicKeys"],
  ["POST", `${TRn}/regenerateKeys`, "Topics_RegenerateKeys", "regenerateTopicKeys", 1],
  ["GET", SB, "Subscriptions_ListAll", "listSubscriptions"],
  ["DELETE", SBn, "Subscriptions_Delete", "deleteSubscription"],
  ["GET", SBn, "Subscriptions_Get", "getSubscription"],
  ["PUT", SBn, "Subscriptions_CreateOrUpdate", "createOrUpdateSubscription", 1],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE: readonly number[] = [429, 502, 503, 504];
const ALLOWED_HOSTS: readonly string[] = ["management.azure.com"];
const PROTECTED_HEADERS: readonly string[] = ["host", "content-length", "transfer-encoding", "connection"];
const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
const MAX_BODY_BYTES = 1_048_576;
const MAX_DEPTH = 16;
const CTL = /[\u0000-\u001f\u007f]/;

function bad(message: string): Error {
  return new Error(message);
}

function hName(name: string): string {
  const lower = name.toLowerCase();
  if (/[^!#$%&'*+.^_`|~0-9a-z-]/.test(lower)) {
    throw bad("Invalid header name");
  }
  if (PROTECTED_HEADERS.includes(lower)) {
    throw bad(`Header not allowed: ${lower}`);
  }
  return name;
}

function hValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw bad("Invalid CRLF sequence in header value");
  }
  if (CTL.test(value)) {
    throw bad("Invalid control character in header value");
  }
  return value;
}

/**
 * Canonicalize a path parameter: decode repeatedly so an encoded traversal
 * cannot slip through, then reject dot segments, separators and control
 * characters before percent-encoding exactly once.
 */
function seg(value: PathValue): string {
  let raw = String(value);
  for (let i = 0; i < 3; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(raw);
    } catch {
      throw bad("Malformed path parameter encoding");
    }
    if (next === raw) {
      break;
    }
    raw = next;
  }
  if (raw.length === 0) {
    throw bad("Empty path parameter");
  }
  if (raw.length > 256) {
    throw bad("Path parameter too long");
  }
  if (CTL.test(raw)) {
    throw bad("Control character in path parameter");
  }
  if (/\.\.|[/\\:]/.test(raw)) {
    throw bad("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.includes(key);
}

/** Deep-copy into null-prototype containers, rejecting pollution keys. */
function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw bad("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      if (isDangerousKey(key)) {
        throw bad(`Forbidden key in payload: ${key}`);
      }
      out[key] = sanitizeJson(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

function serializeBody(body: unknown): string {
  const text = JSON.stringify(sanitizeJson(body));
  if (text !== undefined && text.length > MAX_BODY_BYTES) {
    throw bad("Request body too large");
  }
  return text ?? "null";
}

function redact(message: string, secret?: string): string {
  if (!secret || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}

/** Hardened primitives, exposed for regression testing. */
export const SANITIZERS = {
  headerName: hName,
  headerValue: hValue,
  pathParam: seg,
  json: sanitizeJson,
  body: serializeBody,
  redact,
} as const;

function abortError(): Error {
  return bad("The operation was aborted");
}

/** Await `ms`, rejecting early with `abortError` when `signal` fires. */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  if (signal.aborted) {
    return Promise.reject(abortError());
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });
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

type Params = Record<string, PathValue>;
type CallOptions = RequestOptions | undefined;
type GeneratedFn = (a?: unknown, b?: unknown, c?: CallOptions) => Promise<unknown>;

/**
 * Typed client for the Azure Service Bus management API.
 *
 * Generated methods dispatch through {@link OrchidClient.call} using the
 * `ROWS` operation table, so the URL, the HTTP method and the endpoint
 * manifest can never drift apart.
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
  private pendingToken: Promise<string | undefined> | null = null;
  private lastToken: string | undefined;

  // Generated dispatchers are declared here so the public surface stays typed.
  declare listOperations: (o?: RequestOptions) => Promise<OperationListResult>;
  declare checkNameAvailability: (
    params: SubscriptionScope,
    body: CheckNameAvailability,
    o?: RequestOptions
  ) => Promise<CheckNameAvailabilityResult>;
  declare listNamespacesBySubscription: (params: SubscriptionScope, o?: RequestOptions) => Promise<NamespaceListResult>;
  declare listNamespacesByResourceGroup: (
    params: ResourceGroupScope,
    o?: RequestOptions
  ) => Promise<NamespaceListResult>;
  declare deleteNamespace: (params: NamespaceParams, o?: RequestOptions) => Promise<void>;
  declare getNamespace: (params: NamespaceParams, o?: RequestOptions) => Promise<NamespaceResource>;
  declare updateNamespace: (
    params: NamespaceParams,
    body: NamespaceUpdateParameters,
    o?: RequestOptions
  ) => Promise<NamespaceResource>;
  declare createOrUpdateNamespace: (
    params: NamespaceParams,
    body: NamespaceCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<NamespaceResource>;
  declare listNamespaceAuthorizationRules: (
    params: NamespaceParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleListResult>;
  declare deleteNamespaceAuthorizationRule: (params: NamespaceRuleParams, o?: RequestOptions) => Promise<void>;
  declare getNamespaceAuthorizationRule: (
    params: NamespaceRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare createOrUpdateNamespaceAuthorizationRule: (
    params: NamespaceRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare listNamespaceKeys: (params: NamespaceRuleParams, o?: RequestOptions) => Promise<ResourceListKeys>;
  declare regenerateNamespaceKeys: (
    params: NamespaceRuleParams,
    body: RegenerateKeysParameters,
    o?: RequestOptions
  ) => Promise<ResourceListKeys>;
  declare listQueues: (params: NamespaceParams, o?: RequestOptions) => Promise<QueueListResult>;
  declare deleteQueue: (params: QueueParams, o?: RequestOptions) => Promise<void>;
  declare getQueue: (params: QueueParams, o?: RequestOptions) => Promise<QueueResource>;
  declare createOrUpdateQueue: (
    params: QueueParams,
    body: QueueCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<QueueResource>;
  declare listQueueAuthorizationRules: (
    params: QueueParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleListResult>;
  declare deleteQueueAuthorizationRule: (params: QueueRuleParams, o?: RequestOptions) => Promise<void>;
  declare getQueueAuthorizationRule: (
    params: QueueRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare postQueueAuthorizationRule: (
    params: QueueRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare createOrUpdateQueueAuthorizationRule: (
    params: QueueRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare listQueueKeys: (params: QueueRuleParams, o?: RequestOptions) => Promise<ResourceListKeys>;
  declare regenerateQueueKeys: (
    params: QueueRuleParams,
    body: RegenerateKeysParameters,
    o?: RequestOptions
  ) => Promise<ResourceListKeys>;
  declare listTopics: (params: NamespaceParams, o?: RequestOptions) => Promise<TopicListResult>;
  declare deleteTopic: (params: TopicParams, o?: RequestOptions) => Promise<void>;
  declare getTopic: (params: TopicParams, o?: RequestOptions) => Promise<TopicResource>;
  declare createOrUpdateTopic: (
    params: TopicParams,
    body: TopicCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<TopicResource>;
  declare listTopicAuthorizationRules: (
    params: TopicParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleListResult>;
  declare deleteTopicAuthorizationRule: (params: TopicRuleParams, o?: RequestOptions) => Promise<void>;
  declare getTopicAuthorizationRule: (
    params: TopicRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare postTopicAuthorizationRule: (
    params: TopicRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare createOrUpdateTopicAuthorizationRule: (
    params: TopicRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare listTopicKeys: (params: TopicRuleParams, o?: RequestOptions) => Promise<ResourceListKeys>;
  declare regenerateTopicKeys: (
    params: TopicRuleParams,
    body: RegenerateKeysParameters,
    o?: RequestOptions
  ) => Promise<ResourceListKeys>;
  declare listSubscriptions: (params: TopicParams, o?: RequestOptions) => Promise<SubscriptionListResult>;
  declare deleteSubscription: (params: SubscriptionParams, o?: RequestOptions) => Promise<void>;
  declare getSubscription: (params: SubscriptionParams, o?: RequestOptions) => Promise<SubscriptionResource>;
  declare createOrUpdateSubscription: (
    params: SubscriptionParams,
    body: SubscriptionCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<SubscriptionResource>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? "2015-08-01";
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, GeneratedFn>;
    for (const [method, path, , name, flag] of ROWS) {
      self[name] = (a?: unknown, b?: unknown, c?: CallOptions): Promise<unknown> =>
        flag === 2
          ? this.call(method, path, {}, a as CallOptions)
          : flag === 1
            ? this.call(method, path, a as Params, c, b)
            : this.call(method, path, a as Params, b as CallOptions);
    }
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: object = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw bad(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw bad("Credentials in base URL are not allowed");
    }
    if (!ALLOWED_HOSTS.includes(base.hostname.toLowerCase())) {
      throw bad("Base URL host not allowed (SSRF blocked)");
    }
    const pp = pathParams as Record<string, PathValue>;
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pp[key] === undefined ? this.subscriptionId : pp[key];
      if (value === undefined || value === "") {
        throw bad(`Missing required path parameter: ${key}`);
      }
      return seg(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin || url.hostname.toLowerCase() !== base.hostname.toLowerCase()) {
      throw bad("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (isDangerousKey(key)) {
        throw bad(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** The most recently used bearer token, kept only for message redaction. */
  get lastUsedToken(): string | undefined {
    return this.lastToken;
  }

  /**
   * Resolve the bearer token at most once per in-flight window: concurrent
   * callers share one refresh promise, so an OAuth refresh race can never fire
   * two refreshes or mix a stale token into a later request.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.pendingToken === null) {
      const refresh = this.accessToken;
      this.pendingToken = (async (): Promise<string | undefined> => {
        try {
          return await refresh();
        } finally {
          this.pendingToken = null;
        }
      })();
    }
    return await this.pendingToken;
  }

  /**
   * Execute one endpoint with retries. A caller abort is terminal: it is never
   * retried and it cancels any pending backoff sleep.
   */
  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    o: CallOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, { "api-version": o?.apiVersion ?? this.apiVersion });
    const payload = body === undefined ? undefined : serializeBody(body);

    for (let attempt = 0; ; attempt += 1) {
      if (o?.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      o?.signal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(hName(key), hValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        token = await this.resolveToken();
        if (token) {
          this.lastToken = token;
          headers.set("Authorization", hValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await delay(this.retryDelay(response, attempt), o?.signal);
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${pathTemplate}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || o?.signal?.aborted) {
          throw o?.signal?.aborted && !(error instanceof ApiError) ? abortError() : error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1), o?.signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        o?.signal?.removeEventListener("abort", forwardAbort);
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
