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

const M = "/providers/Microsoft.ServiceBus";
const Q = "/subscriptions/{subscriptionId}";
const G = "/resourceGroups/{resourceGroupName}";
const R = `${Q}${G}${M}`;
const S = `${Q}${M}`;
const N = `${R}/namespaces/{namespaceName}`;
const ar = "/authorizationRules/{authorizationRuleName}";
const NR = `${N}/AuthorizationRules/{authorizationRuleName}`;
const QU = `${N}/queues`;
const QR = `${QU}/{queueName}`;
const QRn = `${QR}${ar}`;
const TP = `${N}/topics`;
const TR = `${TP}/{topicName}`;
const TRn = `${TR}${ar}`;
const SB = `${TR}/subscriptions`;
const SBn = `${SB}/{subscriptionName}`;

/** Compact `[method, path, operationId]` route table. */
const ROUTES: ReadonlyArray<readonly [string, string, string]> = [
  ["GET", `${M}/operations`, "Operations_List"],
  ["POST", `${S}/CheckNameAvailability`, "Namespaces_CheckNameAvailability"],
  ["GET", `${S}/namespaces`, "Namespaces_ListBySubscription"],
  ["GET", `${R}/namespaces`, "Namespaces_ListByResourceGroup"],
  ["DELETE", N, "Namespaces_Delete"],
  ["GET", N, "Namespaces_Get"],
  ["PATCH", N, "Namespaces_Update"],
  ["PUT", N, "Namespaces_CreateOrUpdate"],
  ["GET", `${N}/AuthorizationRules`, "Namespaces_ListAuthorizationRules"],
  ["DELETE", NR, "Namespaces_DeleteAuthorizationRule"],
  ["GET", NR, "Namespaces_GetAuthorizationRule"],
  ["PUT", NR, "Namespaces_CreateOrUpdateAuthorizationRule"],
  ["POST", `${NR}/listKeys`, "Namespaces_ListKeys"],
  ["POST", `${NR}/regenerateKeys`, "Namespaces_RegenerateKeys"],
  ["GET", QU, "Queues_ListAll"],
  ["DELETE", QR, "Queues_Delete"],
  ["GET", QR, "Queues_Get"],
  ["PUT", QR, "Queues_CreateOrUpdate"],
  ["GET", `${QR}/authorizationRules`, "Queues_ListAuthorizationRules"],
  ["DELETE", QRn, "Queues_DeleteAuthorizationRule"],
  ["GET", QRn, "Queues_GetAuthorizationRule"],
  ["POST", QRn, "Queues_PostAuthorizationRule"],
  ["PUT", QRn, "Queues_CreateOrUpdateAuthorizationRule"],
  ["POST", `${QRn}/ListKeys`, "Queues_ListKeys"],
  ["POST", `${QRn}/regenerateKeys`, "Queues_RegenerateKeys"],
  ["GET", TP, "Topics_ListAll"],
  ["DELETE", TR, "Topics_Delete"],
  ["GET", TR, "Topics_Get"],
  ["PUT", TR, "Topics_CreateOrUpdate"],
  ["GET", `${TR}/authorizationRules`, "Topics_ListAuthorizationRules"],
  ["DELETE", TRn, "Topics_DeleteAuthorizationRule"],
  ["GET", TRn, "Topics_GetAuthorizationRule"],
  ["POST", TRn, "Topics_PostAuthorizationRule"],
  ["PUT", TRn, "Topics_CreateOrUpdateAuthorizationRule"],
  ["POST", `${TRn}/ListKeys`, "Topics_ListKeys"],
  ["POST", `${TRn}/regenerateKeys`, "Topics_RegenerateKeys"],
  ["GET", SB, "Subscriptions_ListAll"],
  ["DELETE", SBn, "Subscriptions_Delete"],
  ["GET", SBn, "Subscriptions_Get"],
  ["PUT", SBn, "Subscriptions_CreateOrUpdate"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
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
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-08-01";
const RETRYABLE: readonly number[] = [429, 502, 503, 504];

/** Hosts that may legitimately appear as the API root (SSRF allow-list). */
const ALLOWED_HOSTS: readonly string[] = ["management.azure.com"];

/** Header names a caller may never override through `ClientOptions.headers`. */
const PROTECTED_HEADERS: readonly string[] = ["host", "content-length", "transfer-encoding", "connection"];

const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Cap on a serialized request body, guarding against memory-exhaustion payloads. */
const MAX_BODY_BYTES = 1_048_576;

/** Maximum object/array nesting accepted in a request body. */
const MAX_DEPTH = 16;

/** Strip control characters from a header value, refusing CRLF injection. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a header name (RFC 7230 token) and reject protected/host headers. */
function sanitizeHeaderName(name: string): string {
  const lower = name.toLowerCase();
  if (!/^[!#$%&'*+.^_`|~0-9a-z-]+$/.test(lower)) {
    throw new Error("Invalid header name");
  }
  if (PROTECTED_HEADERS.includes(lower)) {
    throw new Error(`Header not allowed: ${lower}`);
  }
  return name;
}

/**
 * Canonicalize a path parameter.
 *
 * Decodes repeatedly (so `%2e%2e%2f` cannot smuggle a traversal past the check),
 * then rejects dot segments, separators and control characters before
 * percent-encoding the value exactly once.
 */
function sanitizePathParam(value: PathValue): string {
  let raw = String(value);
  for (let i = 0; i < 3; i += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      throw new Error("Malformed path parameter encoding");
    }
    if (decoded === raw) {
      break;
    }
    raw = decoded;
  }
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > 256) {
    throw new Error("Path parameter too long");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Control character in path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes(":")) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Return true when `key` is a prototype-pollution vector. */
function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.includes(key);
}

/**
 * Deep-copy a JSON-ish value into null-prototype containers, dropping any
 * `__proto__`, `constructor` or `prototype` key. The result can be serialized
 * without ever mutating `Object.prototype`.
 */
function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      if (isDangerousKey(key)) {
        throw new Error(`Forbidden key in payload: ${key}`);
      }
      out[key] = sanitizeJson(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/** Serialize a body after prototype-pollution and size checks. */
function serializeBody(body: unknown): string {
  const text = JSON.stringify(sanitizeJson(body));
  if (text !== undefined && text.length > MAX_BODY_BYTES) {
    throw new Error("Request body too large");
  }
  return text ?? "null";
}

/** Replace any occurrence of a secret in a message with a redaction marker. */
function redact(message: string, secret?: string): string {
  if (!secret || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}

/** Hardened primitives, exposed for regression testing. */
export const SANITIZERS = {
  headerName: sanitizeHeaderName,
  headerValue: sanitizeHeaderValue,
  pathParam: sanitizePathParam,
  json: sanitizeJson,
  body: serializeBody,
  redact,
} as const;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Await `ms`, rejecting early with `abortError` when `signal` fires. */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) {
    return sleep(ms);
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

/** Error used for every caller-initiated abort. */
function abortError(): Error {
  return new Error("The operation was aborted");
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
  private pendingToken: Promise<string | undefined> | null = null;
  private lastToken: string | undefined;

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
  buildUrl(pathTemplate: string, pathParams: object = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    if (!ALLOWED_HOSTS.includes(base.hostname.toLowerCase())) {
      throw new Error("Base URL host not allowed (SSRF blocked)");
    }
    const pp = pathParams as Record<string, PathValue>;
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pp[key] === undefined ? this.subscriptionId : pp[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.hostname.toLowerCase() !== base.hostname.toLowerCase()) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (isDangerousKey(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ServiceBus/operations` — list available operations. */
  async listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("GET", `${M}/operations`, {}, o);
  }

  /** `POST .../CheckNameAvailability` — check namespace name availability. */
  async checkNameAvailability(
    params: SubscriptionScope,
    body: CheckNameAvailability,
    o: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.call<CheckNameAvailabilityResult>("POST", `${S}/CheckNameAvailability`, params, o, body);
  }

  /** `GET .../providers/Microsoft.ServiceBus/namespaces` — namespaces of a subscription. */
  async listNamespacesBySubscription(
    params: SubscriptionScope,
    o: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.call<NamespaceListResult>("GET", `${S}/namespaces`, params, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../namespaces` — namespaces of a resource group. */
  async listNamespacesByResourceGroup(
    params: ResourceGroupScope,
    o: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.call<NamespaceListResult>("GET", `${R}/namespaces`, params, o);
  }

  /** `DELETE .../namespaces/{namespaceName}` — delete a namespace. */
  async deleteNamespace(params: NamespaceParams, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", N, params, o);
  }

  /** `GET .../namespaces/{namespaceName}` — get a namespace. */
  async getNamespace(params: NamespaceParams, o: RequestOptions = {}): Promise<NamespaceResource> {
    return this.call<NamespaceResource>("GET", N, params, o);
  }

  /** `PATCH .../namespaces/{namespaceName}` — update a namespace. */
  async updateNamespace(
    params: NamespaceParams,
    body: NamespaceUpdateParameters,
    o: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.call<NamespaceResource>("PATCH", N, params, o, body);
  }

  /** `PUT .../namespaces/{namespaceName}` — create or update a namespace. */
  async createOrUpdateNamespace(
    params: NamespaceParams,
    body: NamespaceCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.call<NamespaceResource>("PUT", N, params, o, body);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` — list namespace rules. */
  async listNamespaceAuthorizationRules(
    params: NamespaceParams,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.call<SharedAccessAuthorizationRuleListResult>("GET", `${N}/AuthorizationRules`, params, o);
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` — delete a namespace rule. */
  async deleteNamespaceAuthorizationRule(params: NamespaceRuleParams, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", NR, params, o);
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` — get a namespace rule. */
  async getNamespaceAuthorizationRule(
    params: NamespaceRuleParams,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>("GET", NR, params, o);
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` — create or update a namespace rule. */
  async createOrUpdateNamespaceAuthorizationRule(
    params: NamespaceRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>("PUT", NR, params, o, body);
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/listKeys` — namespace keys. */
  async listNamespaceKeys(params: NamespaceRuleParams, o: RequestOptions = {}): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>("POST", `${NR}/listKeys`, params, o);
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/regenerateKeys` — regenerate namespace keys. */
  async regenerateNamespaceKeys(
    params: NamespaceRuleParams,
    body: RegenerateKeysParameters,
    o: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>("POST", `${NR}/regenerateKeys`, params, o, body);
  }

  /** `GET .../namespaces/{namespaceName}/queues` — list queues. */
  async listQueues(params: NamespaceParams, o: RequestOptions = {}): Promise<QueueListResult> {
    return this.call<QueueListResult>("GET", QU, params, o);
  }

  /** `DELETE .../queues/{queueName}` — delete a queue. */
  async deleteQueue(params: QueueParams, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", QR, params, o);
  }

  /** `GET .../queues/{queueName}` — get a queue. */
  async getQueue(params: QueueParams, o: RequestOptions = {}): Promise<QueueResource> {
    return this.call<QueueResource>("GET", QR, params, o);
  }

  /** `PUT .../queues/{queueName}` — create or update a queue. */
  async createOrUpdateQueue(
    params: QueueParams,
    body: QueueCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<QueueResource> {
    return this.call<QueueResource>("PUT", QR, params, o, body);
  }

  /** `GET .../queues/{queueName}/authorizationRules` — list queue rules. */
  async listQueueAuthorizationRules(
    params: QueueParams,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.call<SharedAccessAuthorizationRuleListResult>("GET", `${QR}/authorizationRules`, params, o);
  }

  /** `DELETE .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async deleteQueueAuthorizationRule(params: QueueRuleParams, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", QRn, params, o);
  }

  /** `GET .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async getQueueAuthorizationRule(
    params: QueueRuleParams,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>("GET", QRn, params, o);
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async postQueueAuthorizationRule(
    params: QueueRuleParams,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>("POST", QRn, params, o);
  }

  /** `PUT .../queues/{queueName}/authorizationRules/{authorizationRuleName}`. */
  async createOrUpdateQueueAuthorizationRule(
    params: QueueRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>("PUT", QRn, params, o, body);
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}/ListKeys`. */
  async listQueueKeys(params: QueueRuleParams, o: RequestOptions = {}): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>("POST", `${QRn}/ListKeys`, params, o);
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async regenerateQueueKeys(
    params: QueueRuleParams,
    body: RegenerateKeysParameters,
    o: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>("POST", `${QRn}/regenerateKeys`, params, o, body);
  }

  /** `GET .../namespaces/{namespaceName}/topics` — list topics. */
  async listTopics(params: NamespaceParams, o: RequestOptions = {}): Promise<TopicListResult> {
    return this.call<TopicListResult>("GET", TP, params, o);
  }

  /** `DELETE .../topics/{topicName}` — delete a topic. */
  async deleteTopic(params: TopicParams, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", TR, params, o);
  }

  /** `GET .../topics/{topicName}` — get a topic. */
  async getTopic(params: TopicParams, o: RequestOptions = {}): Promise<TopicResource> {
    return this.call<TopicResource>("GET", TR, params, o);
  }

  /** `PUT .../topics/{topicName}` — create or update a topic. */
  async createOrUpdateTopic(
    params: TopicParams,
    body: TopicCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<TopicResource> {
    return this.call<TopicResource>("PUT", TR, params, o, body);
  }

  /** `GET .../topics/{topicName}/authorizationRules` — list topic rules. */
  async listTopicAuthorizationRules(
    params: TopicParams,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.call<SharedAccessAuthorizationRuleListResult>("GET", `${TR}/authorizationRules`, params, o);
  }

  /** `DELETE .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async deleteTopicAuthorizationRule(params: TopicRuleParams, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", TRn, params, o);
  }

  /** `GET .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async getTopicAuthorizationRule(
    params: TopicRuleParams,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>("GET", TRn, params, o);
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async postTopicAuthorizationRule(
    params: TopicRuleParams,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>("POST", TRn, params, o);
  }

  /** `PUT .../topics/{topicName}/authorizationRules/{authorizationRuleName}`. */
  async createOrUpdateTopicAuthorizationRule(
    params: TopicRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.call<SharedAccessAuthorizationRuleResource>("PUT", TRn, params, o, body);
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}/ListKeys`. */
  async listTopicKeys(params: TopicRuleParams, o: RequestOptions = {}): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>("POST", `${TRn}/ListKeys`, params, o);
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async regenerateTopicKeys(
    params: TopicRuleParams,
    body: RegenerateKeysParameters,
    o: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.call<ResourceListKeys>("POST", `${TRn}/regenerateKeys`, params, o, body);
  }

  /** `GET .../topics/{topicName}/subscriptions` — list subscriptions. */
  async listSubscriptions(params: TopicParams, o: RequestOptions = {}): Promise<SubscriptionListResult> {
    return this.call<SubscriptionListResult>("GET", SB, params, o);
  }

  /** `DELETE .../subscriptions/{subscriptionName}` — delete a subscription. */
  async deleteSubscription(params: SubscriptionParams, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", SBn, params, o);
  }

  /** `GET .../subscriptions/{subscriptionName}` — get a subscription. */
  async getSubscription(params: SubscriptionParams, o: RequestOptions = {}): Promise<SubscriptionResource> {
    return this.call<SubscriptionResource>("GET", SBn, params, o);
  }

  /** `PUT .../subscriptions/{subscriptionName}` — create or update a subscription. */
  async createOrUpdateSubscription(
    params: SubscriptionParams,
    body: SubscriptionCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<SubscriptionResource> {
    return this.call<SubscriptionResource>("PUT", SBn, params, o, body);
  }

  /** The most recently used bearer token, kept only for message redaction. */
  get lastUsedToken(): string | undefined {
    return this.lastToken;
  }

  /**
   * Resolve the bearer token at most once per in-flight window.
   *
   * Concurrent callers share one refresh promise, so an OAuth refresh race can
   * never fire two refreshes or mix a stale token into a later request.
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
   * Execute one endpoint with retries.
   *
   * A caller abort is terminal: it is never retried, and it also cancels any
   * pending backoff sleep. Per-attempt timeouts stay retryable.
   */
  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    o: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": o.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : serializeBody(body);
    let lastStatus = 0;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (o.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      o.signal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        token = await this.resolveToken();
        if (token) {
          this.lastToken = token;
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        lastStatus = response.status;
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await delay(this.retryDelay(response, attempt), o.signal);
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${pathTemplate}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || o.signal?.aborted) {
          throw o.signal?.aborted && !(error instanceof ApiError) ? abortError() : error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1), o.signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(lastStatus > 0 ? `Request failed: HTTP ${lastStatus}` : `Request failed: ${method} ${pathTemplate}`);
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
