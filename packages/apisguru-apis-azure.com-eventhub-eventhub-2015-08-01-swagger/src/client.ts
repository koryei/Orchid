/**
 * Zero-dependency TypeScript SDK for the Azure Event Hubs management plane
 * (`apisguru-apis-azure.com-eventhub-eventhub-2015-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.EventHub/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability";
const NAMESPACES_SUB_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces";
const NAMESPACES_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces";
const NAMESPACE_PATH = `${NAMESPACES_RG_PATH}/{namespaceName}`;
const NS_RULES_PATH = `${NAMESPACE_PATH}/AuthorizationRules`;
const NS_RULE_PATH = `${NS_RULES_PATH}/{authorizationRuleName}`;
const EVENTHUBS_PATH = `${NAMESPACE_PATH}/eventhubs`;
const EVENTHUB_PATH = `${EVENTHUBS_PATH}/{eventHubName}`;
const EH_RULES_PATH = `${EVENTHUB_PATH}/authorizationRules`;
const EH_RULE_PATH = `${EH_RULES_PATH}/{authorizationRuleName}`;
const CONSUMER_GROUPS_PATH = `${EVENTHUB_PATH}/consumergroups`;
const CONSUMER_GROUP_PATH = `${CONSUMER_GROUPS_PATH}/{consumerGroupName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "POST", path: CHECK_NAME_PATH, operationId: "Namespaces_CheckNameAvailability" },
  { method: "GET", path: NAMESPACES_SUB_PATH, operationId: "Namespaces_ListBySubscription" },
  { method: "GET", path: NAMESPACES_RG_PATH, operationId: "Namespaces_ListByResourceGroup" },
  { method: "DELETE", path: NAMESPACE_PATH, operationId: "Namespaces_Delete" },
  { method: "GET", path: NAMESPACE_PATH, operationId: "Namespaces_Get" },
  { method: "PATCH", path: NAMESPACE_PATH, operationId: "Namespaces_Update" },
  { method: "PUT", path: NAMESPACE_PATH, operationId: "Namespaces_CreateOrUpdate" },
  { method: "GET", path: NS_RULES_PATH, operationId: "Namespaces_ListAuthorizationRules" },
  { method: "DELETE", path: NS_RULE_PATH, operationId: "Namespaces_DeleteAuthorizationRule" },
  { method: "GET", path: NS_RULE_PATH, operationId: "Namespaces_GetAuthorizationRule" },
  { method: "PUT", path: NS_RULE_PATH, operationId: "Namespaces_CreateOrUpdateAuthorizationRule" },
  { method: "POST", path: `${NS_RULE_PATH}/listKeys`, operationId: "Namespaces_ListKeys" },
  { method: "POST", path: `${NS_RULE_PATH}/regenerateKeys`, operationId: "Namespaces_RegenerateKeys" },
  { method: "GET", path: EVENTHUBS_PATH, operationId: "EventHubs_ListAll" },
  { method: "DELETE", path: EVENTHUB_PATH, operationId: "EventHubs_Delete" },
  { method: "GET", path: EVENTHUB_PATH, operationId: "EventHubs_Get" },
  { method: "PUT", path: EVENTHUB_PATH, operationId: "EventHubs_CreateOrUpdate" },
  { method: "GET", path: EH_RULES_PATH, operationId: "EventHubs_ListAuthorizationRules" },
  { method: "DELETE", path: EH_RULE_PATH, operationId: "EventHubs_DeleteAuthorizationRule" },
  { method: "GET", path: EH_RULE_PATH, operationId: "EventHubs_GetAuthorizationRule" },
  { method: "POST", path: EH_RULE_PATH, operationId: "EventHubs_PostAuthorizationRule" },
  { method: "PUT", path: EH_RULE_PATH, operationId: "EventHubs_CreateOrUpdateAuthorizationRule" },
  { method: "POST", path: `${EH_RULE_PATH}/ListKeys`, operationId: "EventHubs_ListKeys" },
  { method: "POST", path: `${EH_RULE_PATH}/regenerateKeys`, operationId: "EventHubs_RegenerateKeys" },
  { method: "GET", path: CONSUMER_GROUPS_PATH, operationId: "ConsumerGroups_ListAll" },
  { method: "DELETE", path: CONSUMER_GROUP_PATH, operationId: "ConsumerGroups_Delete" },
  { method: "GET", path: CONSUMER_GROUP_PATH, operationId: "ConsumerGroups_Get" },
  { method: "PUT", path: CONSUMER_GROUP_PATH, operationId: "ConsumerGroups_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Access right carried by a shared access authorization rule. */
export type AccessRight = "Manage" | "Send" | "Listen";

/** Key that can be regenerated for an authorization rule. */
export type PolicyKey = "PrimaryKey" | "SecondaryKey";

/** State of a Namespace as reported by the resource provider. */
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

/** Status of an Event Hub entity. */
export type EntityStatus =
  | "Active"
  | "Disabled"
  | "Restoring"
  | "SendDisabled"
  | "ReceiveDisabled"
  | "Creating"
  | "Deleting"
  | "Renaming"
  | "Unknown";

/** Billing tier of a Namespace SKU. */
export type SkuTier = "Basic" | "Standard" | "Premium";

/** Base resource shape shared by every ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource with a location and tags. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** SKU parameters supplied to the create Namespace operation. */
export interface Sku {
  readonly capacity?: number;
  readonly name?: "Basic" | "Standard";
  readonly tier: SkuTier;
}

/** Properties of a Namespace. */
export interface NamespaceProperties {
  readonly createdAt?: string;
  readonly enabled?: boolean;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
  readonly status?: NamespaceState;
  readonly updatedAt?: string;
}

/** Single Namespace item returned by list or get operations. */
export interface NamespaceResource extends TrackedResource {
  readonly properties?: NamespaceProperties;
  readonly sku?: Sku;
}

/** Result of a Namespace list operation. */
export interface NamespaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NamespaceResource[];
}

/** Parameters supplied to the Create Or Update Namespace operation. */
export interface NamespaceCreateOrUpdateParameters {
  readonly location: string;
  readonly properties?: NamespaceProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** Parameters supplied to the Patch/update Namespace operation. */
export interface NamespaceUpdateParameter {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** Parameter supplied to the check Namespace name availability operation. */
export interface CheckNameAvailabilityParameter {
  readonly name: string;
}

/** Why a Namespace name is unavailable. */
export type UnavailableReason =
  | "None"
  | "InvalidName"
  | "SubscriptionIsDisabled"
  | "NameInUse"
  | "NameInLockdown"
  | "TooManyNamespaceInCurrentSubscription";

/** Result of the check Namespace name availability operation. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: UnavailableReason;
}

/** Properties supplied to create or update a shared access authorization rule. */
export interface SharedAccessAuthorizationRuleProperties {
  readonly rights: readonly AccessRight[];
}

/** Single item in a list or get AuthorizationRule operation. */
export interface SharedAccessAuthorizationRuleResource extends Resource {
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** Result of the list Authorization Rules operation. */
export interface SharedAccessAuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SharedAccessAuthorizationRuleResource[];
}

/** Parameters supplied to the Create Or Update Authorization Rules operation. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** Parameters supplied to the regenerate Authorization Rule keys operation. */
export interface RegenerateKeysParameters {
  readonly policykey?: PolicyKey;
}

/** Namespace or Event Hub connection string bundle. */
export interface ResourceListKeys {
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Properties of an Event Hub. */
export interface EventHubProperties {
  readonly createdAt?: string;
  readonly messageRetentionInDays?: number;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly status?: EntityStatus;
  readonly updatedAt?: string;
}

/** Single Event Hub item returned by list or get operations. */
export interface EventHubResource extends Resource {
  readonly properties?: EventHubProperties;
}

/** Result of the list Event Hubs operation. */
export interface EventHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly EventHubResource[];
}

/** Parameters supplied to the Create Or Update Event Hub operation. */
export interface EventHubCreateOrUpdateParameters {
  readonly location: string;
  readonly name?: string;
  readonly properties?: EventHubProperties;
  readonly type?: string;
}

/** Properties supplied to create or update a consumer group. */
export interface ConsumerGroupProperties {
  readonly createdAt?: string;
  readonly eventHubPath?: string;
  readonly updatedAt?: string;
  readonly userMetadata?: string;
}

/** Single item in a list or get consumer group operation. */
export interface ConsumerGroupResource extends Resource {
  readonly properties?: ConsumerGroupProperties;
}

/** Result of the list consumer groups operation. */
export interface ConsumerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConsumerGroupResource[];
}

/** Parameters supplied to the Create Or Update Consumer Group operation. */
export interface ConsumerGroupCreateOrUpdateParameters {
  readonly location: string;
  readonly name?: string;
  readonly properties?: ConsumerGroupProperties;
  readonly type?: string;
}

/** Display metadata of one Event Hub REST API operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One Event Hub REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Event Hub operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /**
   * Async bearer-token source (OAuth refresh). Concurrent requests share a
   * single in-flight refresh so a rotated token is never raced.
   */
  tokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 4194304). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options identifying a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options identifying a Namespace. */
export interface NamespaceParams extends ResourceGroupParams {
  namespaceName: string;
}

/** Options identifying an authorization rule of a Namespace or Event Hub. */
export interface AuthorizationRuleParams extends NamespaceParams {
  authorizationRuleName: string;
}

/** Options identifying an Event Hub. */
export interface EventHubParams extends NamespaceParams {
  eventHubName: string;
}

/** Options identifying an authorization rule of an Event Hub. */
export interface EventHubRuleParams extends EventHubParams {
  authorizationRuleName: string;
}

/** Options identifying a consumer group of an Event Hub. */
export interface ConsumerGroupParams extends EventHubParams {
  consumerGroupName: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-08-01";
const DEFAULT_MAX_RESPONSE_BYTES = 4_194_304;
const MAX_JSON_DEPTH = 64;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]);

const FORBIDDEN_HEADERS = new Set<string>([
  "host",
  "content-length",
  "connection",
  "transfer-encoding",
  "upgrade",
  "expect",
  "proxy-authorization",
]);

const POLLUTION_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /(bearer\s+)[^\s,;"']+/gi,
  /(authorization["'\s]*[:=]\s*["']?)[^"',;\s]+/gi,
  /(sharedaccesskey=)[^&;\s]+/gi,
  /("(?:primary|secondary)(?:Key|ConnectionString)"\s*:\s*")[^"]*/gi,
];

/** Remove credentials from free-form text before it reaches an error or a log. */
export function redact(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "$1[redacted]");
  }
  return out;
}

/** Reject CR/LF/NUL header values so a caller cannot smuggle extra headers. */
function sanitizeHeaderValue(value: string, label: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${label}`);
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${redact(name)}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name}`);
  }
  return name;
}

/**
 * Normalise a path parameter and reject traversal, separators and control
 * characters (including percent-encoded and double-encoded forms).
 */
function assertSafeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  ) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function assertSafeQueryKey(key: string): string {
  if (POLLUTION_KEYS.has(key)) {
    throw new Error(`Forbidden query parameter: ${key}`);
  }
  if (/[\r\n\0]/.test(key)) {
    throw new Error("Invalid CRLF sequence in query parameter name");
  }
  return key;
}

function assertShallow(value: unknown, label: string, maxDepth: number = MAX_JSON_DEPTH): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    const current = item.value;
    if (item.depth > maxDepth) {
      throw new Error(`${label} nesting exceeds ${maxDepth} levels`);
    }
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const entry of Object.values(current)) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    }
  }
}

/** JSON reviver that drops prototype-polluting keys. */
function dropPollutingKeys(key: string, value: unknown): unknown {
  if (POLLUTION_KEYS.has(key)) {
    return undefined;
  }
  return value;
}

function parseJsonSafe(text: string): unknown {
  return JSON.parse(text, dropPollutingKeys);
}

/** Serialise a request body without prototype-polluting keys or deep nesting. */
function serializePayload(body: unknown): string {
  assertShallow(body, "Request body");
  const text = JSON.stringify(body);
  if (text === undefined) {
    return "null";
  }
  return JSON.stringify(parseJsonSafe(text));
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
    return parseJsonSafe(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, redact(text));
    }
    return redact(text);
  }
}

/** Redact every credential-bearing field of a failure body. */
function redactBody(body: unknown): unknown {
  if (body === undefined) {
    return undefined;
  }
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const redacted = redact(text);
  try {
    return parseJsonSafe(redacted);
  } catch {
    return redacted;
  }
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redact(String(message)));
    this.name = "ApiError";
    this.status = status;
    this.body = redactBody(body);
  }
}

/**
 * Typed client for the Azure Event Hubs management plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const namespaces = await client.namespacesListBySubscription({ subscriptionId: sub });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private tokenRefresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const parsed = new URL(base);
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = base;
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value, name);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects protocol downgrades, host/origin overrides, userinfo, backslash
   * normalisation tricks and traversal segments so a hostile path parameter
   * can never redirect a request to another host.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n\0]/.test(path) || path.includes("\\") || path.includes("//")) {
      throw new Error("Invalid endpoint path (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const segments = relative.split("/");
    for (const segment of segments) {
      const lower = segment.toLowerCase();
      if (lower === "." || lower === ".." || lower.includes("%2e") || lower.includes("%2f")) {
        throw new Error("Path traversal segment rejected");
      }
    }
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL are not allowed");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(assertSafeQueryKey(key), String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.EventHub/operations` — list available Event Hub REST API operations. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPERATIONS_PATH, this.query(params.apiVersion), undefined, options);
  }

  /** `POST .../CheckNameAvailability` — check whether a Namespace name is available. */
  async namespacesCheckNameAvailability(
    params: SubscriptionParams & { body: CheckNameAvailabilityParameter },
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    const path = `/subscriptions/${assertSafeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.EventHub/CheckNameAvailability";
    return this.request<CheckNameAvailabilityResult>("POST", path, this.query(params.apiVersion), params.body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces` — list every Namespace. */
  async namespacesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    const path = `/subscriptions/${assertSafeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.EventHub/namespaces`;
    return this.request<NamespaceListResult>("GET", path, this.query(params.apiVersion), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces` — list Namespaces of a group. */
  async namespacesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>("GET", this.namespacesPath(params), this.query(params.apiVersion), undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}` — get one Namespace. */
  async namespacesGet(params: NamespaceParams, options: RequestOptions = {}): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("GET", this.namespacePath(params), this.query(params.apiVersion), undefined, options);
  }

  /** `PUT .../namespaces/{namespaceName}` — create or update a Namespace. */
  async namespacesCreateOrUpdate(
    params: NamespaceParams & { body: NamespaceCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("PUT", this.namespacePath(params), this.query(params.apiVersion), params.body, options);
  }

  /** `PATCH .../namespaces/{namespaceName}` — patch an existing Namespace. */
  async namespacesUpdate(
    params: NamespaceParams & { body: NamespaceUpdateParameter },
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("PATCH", this.namespacePath(params), this.query(params.apiVersion), params.body, options);
  }

  /** `DELETE .../namespaces/{namespaceName}` — delete a Namespace and its resources. */
  async namespacesDelete(params: NamespaceParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.namespacePath(params), this.query(params.apiVersion), undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` — list Namespace authorization rules. */
  async namespacesListAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${this.namespacePath(params)}/AuthorizationRules`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` — get one Namespace authorization rule. */
  async namespacesGetAuthorizationRule(
    params: AuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "GET",
      this.namespaceRulePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` — create or update a Namespace authorization rule. */
  async namespacesCreateOrUpdateAuthorizationRule(
    params: AuthorizationRuleParams & { body: SharedAccessAuthorizationRuleCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      this.namespaceRulePath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` — delete a Namespace authorization rule. */
  async namespacesDeleteAuthorizationRule(
    params: AuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.namespaceRulePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/listKeys` — list Namespace connection strings. */
  async namespacesListKeys(params: AuthorizationRuleParams, options: RequestOptions = {}): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${this.namespaceRulePath(params)}/listKeys`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/regenerateKeys` — regenerate Namespace keys. */
  async namespacesRegenerateKeys(
    params: AuthorizationRuleParams & { body: RegenerateKeysParameters },
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${this.namespaceRulePath(params)}/regenerateKeys`,
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/eventhubs` — list every Event Hub in a Namespace. */
  async eventHubsListAll(params: NamespaceParams, options: RequestOptions = {}): Promise<EventHubListResult> {
    return this.request<EventHubListResult>(
      "GET",
      `${this.namespacePath(params)}/eventhubs`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../eventhubs/{eventHubName}` — get one Event Hub. */
  async eventHubsGet(params: EventHubParams, options: RequestOptions = {}): Promise<EventHubResource> {
    return this.request<EventHubResource>("GET", this.eventHubPath(params), this.query(params.apiVersion), undefined, options);
  }

  /** `PUT .../eventhubs/{eventHubName}` — create or update an Event Hub. */
  async eventHubsCreateOrUpdate(
    params: EventHubParams & { body: EventHubCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<EventHubResource> {
    return this.request<EventHubResource>("PUT", this.eventHubPath(params), this.query(params.apiVersion), params.body, options);
  }

  /** `DELETE .../eventhubs/{eventHubName}` — delete an Event Hub. */
  async eventHubsDelete(params: EventHubParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.eventHubPath(params), this.query(params.apiVersion), undefined, options);
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules` — list Event Hub authorization rules. */
  async eventHubsListAuthorizationRules(
    params: EventHubParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${this.eventHubPath(params)}/authorizationRules`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../authorizationRules/{authorizationRuleName}` — get one Event Hub authorization rule. */
  async eventHubsGetAuthorizationRule(
    params: EventHubRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "GET",
      this.eventHubRulePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../authorizationRules/{authorizationRuleName}` — post an Event Hub authorization rule. */
  async eventHubsPostAuthorizationRule(
    params: EventHubRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "POST",
      this.eventHubRulePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../authorizationRules/{authorizationRuleName}` — create or update an Event Hub authorization rule. */
  async eventHubsCreateOrUpdateAuthorizationRule(
    params: EventHubRuleParams & { body: SharedAccessAuthorizationRuleCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      this.eventHubRulePath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../authorizationRules/{authorizationRuleName}` — delete an Event Hub authorization rule. */
  async eventHubsDeleteAuthorizationRule(params: EventHubRuleParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.eventHubRulePath(params), this.query(params.apiVersion), undefined, options);
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/ListKeys` — list Event Hub connection strings. */
  async eventHubsListKeys(params: EventHubRuleParams, options: RequestOptions = {}): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${this.eventHubRulePath(params)}/ListKeys`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/regenerateKeys` — regenerate Event Hub keys. */
  async eventHubsRegenerateKeys(
    params: EventHubRuleParams & { body: RegenerateKeysParameters },
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${this.eventHubRulePath(params)}/regenerateKeys`,
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../eventhubs/{eventHubName}/consumergroups` — list consumer groups of an Event Hub. */
  async consumerGroupsListAll(params: EventHubParams, options: RequestOptions = {}): Promise<ConsumerGroupListResult> {
    return this.request<ConsumerGroupListResult>(
      "GET",
      `${this.eventHubPath(params)}/consumergroups`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../consumergroups/{consumerGroupName}` — get one consumer group. */
  async consumerGroupsGet(params: ConsumerGroupParams, options: RequestOptions = {}): Promise<ConsumerGroupResource> {
    return this.request<ConsumerGroupResource>(
      "GET",
      this.consumerGroupPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../consumergroups/{consumerGroupName}` — create or update a consumer group. */
  async consumerGroupsCreateOrUpdate(
    params: ConsumerGroupParams & { body: ConsumerGroupCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<ConsumerGroupResource> {
    return this.request<ConsumerGroupResource>(
      "PUT",
      this.consumerGroupPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../consumergroups/{consumerGroupName}` — delete a consumer group. */
  async consumerGroupsDelete(params: ConsumerGroupParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.consumerGroupPath(params), this.query(params.apiVersion), undefined, options);
  }

  private query(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private namespacesPath(params: ResourceGroupParams): string {
    return `/subscriptions/${assertSafeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${assertSafeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.EventHub/namespaces";
  }

  private namespacePath(params: NamespaceParams): string {
    return `${this.namespacesPath(params)}/${assertSafeSegment(params.namespaceName, "namespaceName")}`;
  }

  private namespaceRulePath(params: AuthorizationRuleParams): string {
    return `${this.namespacePath(params)}/AuthorizationRules/${assertSafeSegment(params.authorizationRuleName, "authorizationRuleName")}`;
  }

  private eventHubPath(params: EventHubParams): string {
    return `${this.namespacePath(params)}/eventhubs/${assertSafeSegment(params.eventHubName, "eventHubName")}`;
  }

  private eventHubRulePath(params: EventHubRuleParams): string {
    return `${this.eventHubPath(params)}/authorizationRules/${assertSafeSegment(params.authorizationRuleName, "authorizationRuleName")}`;
  }

  private consumerGroupPath(params: ConsumerGroupParams): string {
    return `${this.eventHubPath(params)}/consumergroups/${assertSafeSegment(params.consumerGroupName, "consumerGroupName")}`;
  }

  /**
   * Resolve the bearer token. Concurrent callers share one in-flight refresh
   * promise so a rotating OAuth token is fetched exactly once per race.
   */
  private async bearerToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.tokenRefresh === null) {
      this.tokenRefresh = this.tokenProvider().finally(() => {
        this.tokenRefresh = null;
      });
    }
    return this.tokenRefresh;
  }

  private async readCapped(response: Response): Promise<string> {
    const declared = response.headers.get("Content-Length");
    if (declared !== null && Number(declared) > this.maxResponseBytes) {
      throw new ApiError("Response body exceeds size limit", response.status, undefined);
    }
    if (response.body === null) {
      return "";
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value) {
        total += value.byteLength;
        if (total > this.maxResponseBytes) {
          await reader.cancel();
          throw new ApiError("Response body exceeds size limit", response.status, undefined);
        }
        chunks.push(value);
      }
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(merged);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const upperMethod = method.toUpperCase();
    if (!ALLOWED_METHODS.has(upperMethod)) {
      throw new Error(`Unsupported HTTP method: ${redact(method)}`);
    }
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serializePayload(body);
    let lastError: unknown = null;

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
        const token = await this.bearerToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token, "authorization")}`);
        }
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await this.readCapped(response);
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${path}`);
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
