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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the Azure Event Hubs management plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const namespaces = await client.namespacesListBySubscription({ subscriptionId: sub });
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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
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
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.EventHub/CheckNameAvailability";
    return this.request<CheckNameAvailabilityResult>("POST", path, this.query(params.apiVersion), params.body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces` — list every Namespace. */
  async namespacesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.EventHub/namespaces`;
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
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.EventHub/namespaces";
  }

  private namespacePath(params: NamespaceParams): string {
    return `${this.namespacesPath(params)}/${encodeSegment(params.namespaceName, "namespaceName")}`;
  }

  private namespaceRulePath(params: AuthorizationRuleParams): string {
    return `${this.namespacePath(params)}/AuthorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`;
  }

  private eventHubPath(params: EventHubParams): string {
    return `${this.namespacePath(params)}/eventhubs/${encodeSegment(params.eventHubName, "eventHubName")}`;
  }

  private eventHubRulePath(params: EventHubRuleParams): string {
    return `${this.eventHubPath(params)}/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`;
  }

  private consumerGroupPath(params: ConsumerGroupParams): string {
    return `${this.eventHubPath(params)}/consumergroups/${encodeSegment(params.consumerGroupName, "consumerGroupName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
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
