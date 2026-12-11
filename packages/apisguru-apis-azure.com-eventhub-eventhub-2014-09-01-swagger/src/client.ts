/**
 * Zero-dependency TypeScript SDK for the Azure Event Hub management API
 * (`apisguru-apis-azure.com-eventhub-eventhub-2014-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.EventHub/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability",
    operationId: "Namespaces_CheckNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNamespaceAvailability",
    operationId: "Namespaces_CheckNameSpaceAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces",
    operationId: "Namespaces_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces",
    operationId: "Namespaces_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
    operationId: "Namespaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
    operationId: "Namespaces_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
    operationId: "Namespaces_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
    operationId: "Namespaces_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules",
    operationId: "Namespaces_ListAuthorizationRules",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules",
    operationId: "Namespaces_ListPostAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_PostAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs",
    operationId: "EventHubs_ListAll",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}",
    operationId: "EventHubs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}",
    operationId: "EventHubs_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}",
    operationId: "EventHubs_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules",
    operationId: "EventHubs_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}",
    operationId: "EventHubs_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}",
    operationId: "EventHubs_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}",
    operationId: "EventHubs_PostAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}",
    operationId: "EventHubs_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups",
    operationId: "ConsumerGroups_ListAll",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups/{consumerGroupName}",
    operationId: "ConsumerGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups/{consumerGroupName}",
    operationId: "ConsumerGroups_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups/{consumerGroupName}",
    operationId: "ConsumerGroups_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Rights associated with a shared access authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** Specifies the reason for the unavailability of the service. */
export type UnavailableReason =
  | "None"
  | "InvalidName"
  | "SubscriptionIsDisabled"
  | "NameInUse"
  | "NameInLockdown"
  | "TooManyNamespaceInCurrentSubscription";

/** State of a Namespace. */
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

/** Enumerates the possible values for the status of an Event Hub. */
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

/** The Resource definition shared by every Event Hub ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Definition of a tracked ARM resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** SKU parameters supplied to the create Namespace operation. */
export interface Sku {
  readonly capacity?: number;
  readonly name?: "Basic" | "Standard";
  readonly tier: "Basic" | "Standard" | "Premium";
}

/** Properties of a Namespace supplied for create or update. */
export interface NamespaceProperties {
  readonly createdAt?: string;
  readonly enabled?: boolean;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
  readonly status?: NamespaceState;
  readonly updatedAt?: string;
}

/** Single Namespace item in List or Get Operation. */
export interface NamespaceResource extends TrackedResource {
  readonly properties?: NamespaceProperties;
  readonly sku?: Sku;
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

/** The response of the List Namespace operation. */
export interface NamespaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NamespaceResource[];
}

/** Parameters supplied to check Namespace name availability. */
export interface CheckNameAvailabilityParameter {
  readonly name: string;
}

/** The Result of the CheckNameAvailability operation. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: UnavailableReason;
}

/** A Event Hub REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of the request to list Event Hub operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Properties supplied to the Create Or Update Consumer Group operation. */
export interface ConsumerGroupProperties {
  readonly createdAt?: string;
  readonly eventHubPath?: string;
  readonly updatedAt?: string;
  readonly userMetadata?: string;
}

/** Single item in List or Get Consumer group operation. */
export interface ConsumerGroupResource extends Resource {
  readonly properties?: ConsumerGroupProperties;
}

/** Parameters supplied to the Create Or Update Consumer Group operation. */
export interface ConsumerGroupCreateOrUpdateParameters {
  readonly location: string;
  readonly name?: string;
  readonly properties?: ConsumerGroupProperties;
  readonly type?: string;
}

/** The result of the List Consumer Group operation. */
export interface ConsumerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConsumerGroupResource[];
}

/** Properties supplied to the Create Or Update Event Hub operation. */
export interface EventHubProperties {
  readonly createdAt?: string;
  readonly messageRetentionInDays?: number;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly status?: EntityStatus;
  readonly updatedAt?: string;
}

/** Single item in List or Get Event Hub operation. */
export interface EventHubResource extends Resource {
  readonly properties?: EventHubProperties;
}

/** Parameters supplied to the Create Or Update Event Hub operation. */
export interface EventHubCreateOrUpdateParameters {
  readonly location: string;
  readonly name?: string;
  readonly properties?: EventHubProperties;
  readonly type?: string;
}

/** The result of the List EventHubs operation. */
export interface EventHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly EventHubResource[];
}

/** Properties supplied to create or update a SharedAccessAuthorizationRule. */
export interface SharedAccessAuthorizationRuleProperties {
  readonly rights: readonly AccessRights[];
}

/** AuthorizationRule properties returned by the POST operation. */
export interface SharedAccessAuthorizationRulePostProperties {
  readonly claimType?: string;
  readonly claimValue?: string;
  readonly createdTime?: string;
  readonly keyName?: string;
  readonly modifiedTime?: string;
  readonly primaryKey?: string;
  readonly rights: readonly AccessRights[];
  readonly secondaryKey?: string;
}

/** Single item in a List or Get AuthorizationRule operation. */
export interface SharedAccessAuthorizationRuleResource extends Resource {
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** Single item in a List or Get AuthorizationRule operation (POST variant). */
export interface SharedAccessAuthorizationRulePostResource extends Resource {
  readonly properties?: SharedAccessAuthorizationRulePostProperties;
}

/** Parameters supplied to the Create Or Update Authorization Rules operation. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** The response from the List Namespace operation. */
export interface SharedAccessAuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SharedAccessAuthorizationRuleResource[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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

/** Parameters identifying one Event Hub namespace. */
export interface NamespaceParams {
  readonly resourceGroupName: string;
  readonly namespaceName: string;
}

/** Parameters identifying one namespace authorization rule. */
export interface NamespaceRuleParams extends NamespaceParams {
  readonly authorizationRuleName: string;
}

/** Parameters identifying one Event Hub. */
export interface EventHubParams extends NamespaceParams {
  readonly eventHubName: string;
}

/** Parameters identifying one Event Hub authorization rule. */
export interface EventHubRuleParams extends EventHubParams {
  readonly authorizationRuleName: string;
}

/** Parameters identifying one consumer group. */
export interface ConsumerGroupParams extends EventHubParams {
  readonly consumerGroupName: string;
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
const SUB_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub";
const NS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}";
const NS_RULE_PATH = `${NS_PATH}/AuthorizationRules/{authorizationRuleName}`;
const HUB_PATH = `${NS_PATH}/eventhubs/{eventHubName}`;
const HUB_RULE_PATH = `${HUB_PATH}/authorizationRules/{authorizationRuleName}`;
const GROUP_PATH = `${HUB_PATH}/consumergroups/{consumerGroupName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_PAYLOAD_DEPTH = 32;
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_PATH_CHARS = /\.\.|\/|\\|[\u0000-\u001f\u007f]/;
const ABSOLUTE_PATH = /^(?:\/\/|[a-zA-Z][a-zA-Z0-9+.-]*:)/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  let current = raw;
  for (let round = 0; round < 3; round += 1) {
    if (UNSAFE_PATH_CHARS.test(current)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    if (decoded === current) {
      return encodeURIComponent(raw);
    }
    current = decoded;
  }
  if (UNSAFE_PATH_CHARS.test(current)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Unsafe payload: nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      throw new Error("Unsafe payload: unexpected prototype");
    }
    for (const key of Object.keys(value)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe payload key: ${key}`);
      }
      assertSafePayload((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

function redact(message: string, token: string | undefined): string {
  if (!token) {
    return message;
  }
  return message.split(token).join("[REDACTED]");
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
 * Typed client for the Azure Event Hub management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const namespaces = await client.listNamespacesBySubscription();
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
  private refreshPromise: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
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
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    if (ABSOLUTE_PATH.test(pathTemplate)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (ABSOLUTE_PATH.test(resolved)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol || url.hostname !== base.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.EventHub/operations` — list available REST API operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", `${SUB_PATH}/operations`, {}, undefined, options);
  }

  /** `POST .../CheckNameAvailability` — check namespace name availability. */
  async checkNameAvailability(
    body: CheckNameAvailabilityParameter,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `${SUB_PATH}/CheckNameAvailability`,
      {},
      body,
      options
    );
  }

  /** `POST .../CheckNamespaceAvailability` — check namespace name availability (legacy path). */
  async checkNamespaceAvailability(
    body: CheckNameAvailabilityParameter,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `${SUB_PATH}/CheckNamespaceAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET .../Microsoft.EventHub/namespaces` — list namespaces in a subscription. */
  async listNamespacesBySubscription(options: RequestOptions = {}): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>("GET", `${SUB_PATH}/namespaces`, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../namespaces` — list namespaces in a resource group. */
  async listNamespacesByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces",
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}` — get one namespace. */
  async getNamespace(params: NamespaceParams, options: RequestOptions = {}): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("GET", NS_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../namespaces/{namespaceName}` — create or update a namespace (long running). */
  async createOrUpdateNamespace(
    params: NamespaceParams,
    body: NamespaceCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("PUT", NS_PATH, { ...params }, body, options);
  }

  /** `PATCH .../namespaces/{namespaceName}` — update a namespace. */
  async updateNamespace(
    params: NamespaceParams,
    body: NamespaceUpdateParameter,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("PATCH", NS_PATH, { ...params }, body, options);
  }

  /** `DELETE .../namespaces/{namespaceName}` — delete a namespace (long running). */
  async deleteNamespace(params: NamespaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", NS_PATH, { ...params }, undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` — list namespace rules. */
  async listAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${NS_PATH}/AuthorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules` — list namespace rules via POST. */
  async listPostAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "POST",
      `${NS_PATH}/AuthorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` — get one namespace rule. */
  async getAuthorizationRule(
    params: NamespaceRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "GET",
      NS_RULE_PATH,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}` — get one namespace rule via POST. */
  async postAuthorizationRule(
    params: NamespaceRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRulePostResource> {
    return this.request<SharedAccessAuthorizationRulePostResource>(
      "POST",
      NS_RULE_PATH,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` — create or update a namespace rule. */
  async createOrUpdateAuthorizationRule(
    params: NamespaceRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      NS_RULE_PATH,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` — delete a namespace rule. */
  async deleteAuthorizationRule(params: NamespaceRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", NS_RULE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}/eventhubs` — list Event Hubs in a namespace. */
  async listEventHubs(params: NamespaceParams, options: RequestOptions = {}): Promise<EventHubListResult> {
    return this.request<EventHubListResult>(
      "GET",
      `${NS_PATH}/eventhubs`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../eventhubs/{eventHubName}` — get one Event Hub. */
  async getEventHub(params: EventHubParams, options: RequestOptions = {}): Promise<EventHubResource> {
    return this.request<EventHubResource>("GET", HUB_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../eventhubs/{eventHubName}` — create or update an Event Hub. */
  async createOrUpdateEventHub(
    params: EventHubParams,
    body: EventHubCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventHubResource> {
    return this.request<EventHubResource>("PUT", HUB_PATH, { ...params }, body, options);
  }

  /** `DELETE .../eventhubs/{eventHubName}` — delete an Event Hub. */
  async deleteEventHub(params: EventHubParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", HUB_PATH, { ...params }, undefined, options);
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules` — list Event Hub rules. */
  async listEventHubAuthorizationRules(
    params: EventHubParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${HUB_PATH}/authorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  async getEventHubAuthorizationRule(
    params: EventHubRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "GET",
      HUB_RULE_PATH,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  async postEventHubAuthorizationRule(
    params: EventHubRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRulePostResource> {
    return this.request<SharedAccessAuthorizationRulePostResource>(
      "POST",
      HUB_RULE_PATH,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  async createOrUpdateEventHubAuthorizationRule(
    params: EventHubRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      HUB_RULE_PATH,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  async deleteEventHubAuthorizationRule(params: EventHubRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", HUB_RULE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../consumergroups` — list consumer groups in an Event Hub. */
  async listConsumerGroups(params: EventHubParams, options: RequestOptions = {}): Promise<ConsumerGroupListResult> {
    return this.request<ConsumerGroupListResult>(
      "GET",
      `${HUB_PATH}/consumergroups`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../consumergroups/{consumerGroupName}` — get one consumer group. */
  async getConsumerGroup(
    params: ConsumerGroupParams,
    options: RequestOptions = {}
  ): Promise<ConsumerGroupResource> {
    return this.request<ConsumerGroupResource>("GET", GROUP_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../consumergroups/{consumerGroupName}` — create or update a consumer group. */
  async createOrUpdateConsumerGroup(
    params: ConsumerGroupParams,
    body: ConsumerGroupCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ConsumerGroupResource> {
    return this.request<ConsumerGroupResource>("PUT", GROUP_PATH, { ...params }, body, options);
  }

  /** `DELETE .../consumergroups/{consumerGroupName}` — delete a consumer group. */
  async deleteConsumerGroup(params: ConsumerGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", GROUP_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      return source;
    }
    if (this.refreshPromise === null) {
      const pending = Promise.resolve()
        .then(() => source())
        .finally(() => {
          this.refreshPromise = null;
        });
      this.refreshPromise = pending;
    }
    return this.refreshPromise;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
          redirect: "error",
        });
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
        const message = error instanceof Error ? error.message : `Request failed: ${method} ${pathTemplate}`;
        throw new Error(redact(message, token));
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
