/**
 * Zero-dependency TypeScript SDK for the Azure NotificationHubs management API
 * (`apisguru-apis-azure.com-notificationhubs-2017-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import { abortError, isAborted } from "./abort";
import {
  SecurityError,
  TokenCache,
  assertPayloadBudget,
  encodePathSegment,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  type TokenProvider,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces";
const NS_ONE = `${NS_BASE}/{namespaceName}`;
const NS_RULE = `${NS_ONE}/AuthorizationRules/{authorizationRuleName}`;
const HUB_BASE = `${NS_ONE}/notificationHubs`;
const HUB_ONE = `${HUB_BASE}/{notificationHubName}`;
const HUB_RULE = `${HUB_ONE}/AuthorizationRules/{authorizationRuleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.NotificationHubs/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability",
    operationId: "Namespaces_CheckAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/namespaces",
    operationId: "Namespaces_ListAll",
  },
  { method: "GET", path: NS_BASE, operationId: "Namespaces_List" },
  { method: "DELETE", path: NS_ONE, operationId: "Namespaces_Delete" },
  { method: "GET", path: NS_ONE, operationId: "Namespaces_Get" },
  { method: "PATCH", path: NS_ONE, operationId: "Namespaces_Patch" },
  { method: "PUT", path: NS_ONE, operationId: "Namespaces_CreateOrUpdate" },
  { method: "GET", path: `${NS_ONE}/AuthorizationRules`, operationId: "Namespaces_ListAuthorizationRules" },
  { method: "DELETE", path: NS_RULE, operationId: "Namespaces_DeleteAuthorizationRule" },
  { method: "GET", path: NS_RULE, operationId: "Namespaces_GetAuthorizationRule" },
  { method: "PUT", path: NS_RULE, operationId: "Namespaces_CreateOrUpdateAuthorizationRule" },
  { method: "POST", path: `${NS_RULE}/listKeys`, operationId: "Namespaces_ListKeys" },
  { method: "POST", path: `${NS_RULE}/regenerateKeys`, operationId: "Namespaces_RegenerateKeys" },
  {
    method: "POST",
    path: `${NS_ONE}/checkNotificationHubAvailability`,
    operationId: "NotificationHubs_CheckNotificationHubAvailability",
  },
  { method: "GET", path: HUB_BASE, operationId: "NotificationHubs_List" },
  { method: "DELETE", path: HUB_ONE, operationId: "NotificationHubs_Delete" },
  { method: "GET", path: HUB_ONE, operationId: "NotificationHubs_Get" },
  { method: "PATCH", path: HUB_ONE, operationId: "NotificationHubs_Patch" },
  { method: "PUT", path: HUB_ONE, operationId: "NotificationHubs_CreateOrUpdate" },
  { method: "GET", path: `${HUB_ONE}/AuthorizationRules`, operationId: "NotificationHubs_ListAuthorizationRules" },
  { method: "DELETE", path: HUB_RULE, operationId: "NotificationHubs_DeleteAuthorizationRule" },
  { method: "GET", path: HUB_RULE, operationId: "NotificationHubs_GetAuthorizationRule" },
  { method: "PUT", path: HUB_RULE, operationId: "NotificationHubs_CreateOrUpdateAuthorizationRule" },
  { method: "POST", path: `${HUB_RULE}/listKeys`, operationId: "NotificationHubs_ListKeys" },
  { method: "POST", path: `${HUB_RULE}/regenerateKeys`, operationId: "NotificationHubs_RegenerateKeys" },
  { method: "POST", path: `${HUB_ONE}/debugsend`, operationId: "NotificationHubs_DebugSend" },
  { method: "POST", path: `${HUB_ONE}/pnsCredentials`, operationId: "NotificationHubs_GetPnsCredentials" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** The `{ id, name, type }` shape shared by Azure resources. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The Sku description for a namespace. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name: "Free" | "Basic" | "Standard";
  readonly size?: string;
  readonly tier?: string;
}

/** Namespace properties. */
export interface NamespaceProperties {
  readonly createdAt?: string;
  readonly critical?: boolean;
  readonly dataCenter?: string;
  readonly enabled?: boolean;
  readonly metricId?: string;
  readonly name?: string;
  readonly namespaceType?: "Messaging" | "NotificationHub";
  readonly provisioningState?: string;
  readonly region?: string;
  readonly scaleUnit?: string;
  readonly serviceBusEndpoint?: string;
  readonly status?: string;
  readonly subscriptionId?: string;
  readonly updatedAt?: string;
}

/** Description of a Namespace resource. */
export interface NamespaceResource extends Resource {
  readonly properties?: NamespaceProperties;
}

/** The response of the List Namespace operation. */
export interface NamespaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NamespaceResource[];
}

/** Parameters supplied to the Check Name Availability operation. */
export interface CheckAvailabilityParameters {
  readonly id?: string;
  readonly isAvailiable?: boolean;
  readonly location?: string;
  readonly name: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the Check Name Availability operation. */
export interface CheckAvailabilityResult extends Resource {
  readonly isAvailiable?: boolean;
}

/** Parameters supplied to the CreateOrUpdate Namespace operation. */
export interface NamespaceCreateOrUpdateParameters extends Resource {
  readonly properties?: NamespaceProperties;
}

/** Parameters supplied to the Patch Namespace operation. */
export interface NamespacePatchParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** SharedAccessAuthorizationRule properties. */
export interface SharedAccessAuthorizationRuleProperties {
  readonly claimType?: string;
  readonly claimValue?: string;
  readonly createdTime?: string;
  readonly keyName?: string;
  readonly modifiedTime?: string;
  readonly primaryKey?: string;
  readonly revision?: number;
  readonly rights?: readonly ("Manage" | "Send" | "Listen")[];
  readonly secondaryKey?: string;
}

/** Description of a Namespace AuthorizationRule. */
export interface SharedAccessAuthorizationRuleResource extends Resource {
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** The response of the List AuthorizationRules operation. */
export interface SharedAccessAuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SharedAccessAuthorizationRuleResource[];
}

/** Parameters supplied to the CreateOrUpdate AuthorizationRules operation. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters {
  readonly properties: SharedAccessAuthorizationRuleProperties;
}

/** Namespace/NotificationHub connection string bundle. */
export interface ResourceListKeys {
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Namespace/NotificationHub regenerate-keys payload. */
export interface PolicykeyResource {
  readonly policyKey?: string;
}

/** NotificationHub properties. */
export interface NotificationHubProperties {
  readonly admCredential?: JsonObject;
  readonly apnsCredential?: JsonObject;
  readonly authorizationRules?: readonly SharedAccessAuthorizationRuleProperties[];
  readonly baiduCredential?: JsonObject;
  readonly gcmCredential?: JsonObject;
  readonly mpnsCredential?: JsonObject;
  readonly name?: string;
  readonly registrationTtl?: string;
  readonly wnsCredential?: JsonObject;
}

/** Description of a NotificationHub resource. */
export interface NotificationHubResource extends Resource {
  readonly properties?: NotificationHubProperties;
}

/** The response of the List NotificationHub operation. */
export interface NotificationHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly NotificationHubResource[];
}

/** Parameters supplied to the CreateOrUpdate NotificationHub operation. */
export interface NotificationHubCreateOrUpdateParameters extends Resource {
  readonly properties: NotificationHubProperties;
}

/** Parameters supplied to the Patch NotificationHub operation. */
export interface NotificationHubPatchParameters extends Resource {
  readonly properties?: NotificationHubProperties;
}

/** Debug send payload. */
export interface DebugSendParameters {
  readonly [key: string]: JsonValue;
}

/** Debug send result. */
export interface DebugSendResult {
  readonly failure?: number;
  readonly results?: JsonObject;
  readonly success?: number;
}

/** Debug send response. */
export interface DebugSendResponse extends Resource {
  readonly properties?: DebugSendResult;
}

/** NotificationHub PNS credential descriptions. */
export interface PnsCredentialsProperties {
  readonly admCredential?: JsonObject;
  readonly apnsCredential?: JsonObject;
  readonly baiduCredential?: JsonObject;
  readonly gcmCredential?: JsonObject;
  readonly mpnsCredential?: JsonObject;
  readonly wnsCredential?: JsonObject;
}

/** Description of a NotificationHub PNS Credentials resource. */
export interface PnsCredentialsResource extends Resource {
  readonly properties?: PnsCredentialsProperties;
}

/** A NotificationHubs REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of the request to list NotificationHubs operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Error response returned by the NotificationHubs service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Default `api-version` query parameter (default `2017-04-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Single-flight token source; concurrent refreshes are collapsed into one. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum serialised JSON request body size in characters (default 1000000). */
  maxPayloadChars?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters shared by most operations. */
export interface SubscriptionOptions {
  subscriptionId?: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupOptions extends SubscriptionOptions {
  resourceGroupName: string;
}

/** Path parameters for namespace scoped operations. */
export interface NamespaceOptions extends ResourceGroupOptions {
  namespaceName: string;
}

/** Path parameters for namespace authorization-rule operations. */
export interface NamespaceRuleOptions extends NamespaceOptions {
  authorizationRuleName: string;
}

/** Path parameters for notification-hub scoped operations. */
export interface NotificationHubOptions extends NamespaceOptions {
  notificationHubName: string;
}

/** Path parameters for notification-hub authorization-rule operations. */
export interface NotificationHubRuleOptions extends NotificationHubOptions {
  authorizationRuleName: string;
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
const DEFAULT_API_VERSION = "2017-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_DETAIL_CHARS = 240;
const MAX_RETRY_AFTER_MS = 2_000;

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

/** Summarise an error payload for an exception message (secrets still redacted). */
function describeFailure(body: unknown): string {
  if (body === null || body === undefined) {
    return "";
  }
  if (typeof body === "string") {
    return body.slice(0, MAX_DETAIL_CHARS);
  }
  if (typeof body === "object") {
    const record = body as Record<string, unknown>;
    const parts: string[] = [];
    for (const key of ["code", "message", "error", "primaryKey", "connectionString"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        parts.push(`${key}: ${value}`);
      } else if (value !== undefined && value !== null && typeof value === "object") {
        parts.push(`${key}: ${JSON.stringify(value)}`);
      }
    }
    return parts.join(" | ").slice(0, MAX_DETAIL_CHARS);
  }
  return String(body).slice(0, MAX_DETAIL_CHARS);
}

/**
 * Typed client for the Azure NotificationHubs management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000", accessToken: token });
 * const namespaces = await client.namespacesListAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly tokenCache: TokenCache | null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxPayloadChars: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenCache = options.tokenProvider ? new TokenCache(options.tokenProvider) : null;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxPayloadChars = options.maxPayloadChars ?? 1_000_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects authority-style paths, non-HTTP(S) schemes, embedded credentials
   * and any `.`/`..` path segment (`..`, `%2e%2e`, …) so a hostile path
   * parameter can never escape the configured API origin.
   */
  buildUrl(path: string, search?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const segment of relative.split("/")) {
      let decoded: string;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        throw new SecurityError("Malformed percent-encoding in request path");
      }
      if (decoded === "." || decoded === "..") {
        throw new SecurityError("Path traversal is not allowed in request path");
      }
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new SecurityError("Credentials in the URL are not allowed (SSRF blocked)");
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(search ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve `{subscriptionId}` from the argument, the client option or throw. */
  private subscription(value?: string): string {
    const resolved = value ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("subscriptionId is required (pass it to the client or the call)");
    }
    return encodePathSegment("subscriptionId", resolved);
  }

  /** Credentials that must never appear in a message, log or tool result. */
  private knownSecrets(): string[] {
    const secrets: string[] = [];
    if (this.accessToken) {
      secrets.push(this.accessToken);
    }
    const cached = this.tokenCache?.current;
    if (cached) {
      secrets.push(cached);
    }
    return secrets;
  }

  // ------------------------------------------------------------------ Operations

  /** `GET /providers/Microsoft.NotificationHubs/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.NotificationHubs/operations",
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  // ------------------------------------------------------------------ Namespaces

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability` */
  async namespacesCheckAvailability(
    body: CheckAvailabilityParameters,
    params: SubscriptionOptions = {},
    options: RequestOptions = {}
  ): Promise<CheckAvailabilityResult> {
    return this.request<CheckAvailabilityResult>(
      "POST",
      `/subscriptions/${this.subscription(params.subscriptionId)}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability`,
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/namespaces` */
  async namespacesListAll(
    params: SubscriptionOptions = {},
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>(
      "GET",
      `/subscriptions/${this.subscription(params.subscriptionId)}/providers/Microsoft.NotificationHubs/namespaces`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../namespaces` */
  async namespacesList(
    params: ResourceGroupOptions,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>(
      "GET",
      this.namespaceCollectionPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}` */
  async namespacesDelete(params: NamespaceOptions, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.namespacePath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}` */
  async namespacesGet(
    params: NamespaceOptions,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>(
      "GET",
      this.namespacePath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../namespaces/{namespaceName}` */
  async namespacesPatch(
    body: NamespacePatchParameters,
    params: NamespaceOptions,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>(
      "PATCH",
      this.namespacePath(params),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}` */
  async namespacesCreateOrUpdate(
    body: NamespaceCreateOrUpdateParameters,
    params: NamespaceOptions,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>(
      "PUT",
      this.namespacePath(params),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  // ----------------------------------------------------- Namespace auth rules

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` */
  async namespacesListAuthorizationRules(
    params: NamespaceOptions,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${this.namespacePath(params)}/AuthorizationRules`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}` */
  async namespacesDeleteAuthorizationRule(
    params: NamespaceRuleOptions,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.namespaceRulePath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}` */
  async namespacesGetAuthorizationRule(
    params: NamespaceRuleOptions,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "GET",
      this.namespaceRulePath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}` */
  async namespacesCreateOrUpdateAuthorizationRule(
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    params: NamespaceRuleOptions,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      this.namespaceRulePath(params),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys` */
  async namespacesListKeys(
    params: NamespaceRuleOptions,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "POST",
      `${this.namespaceRulePath(params)}/listKeys`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys` */
  async namespacesRegenerateKeys(
    body: PolicykeyResource,
    params: NamespaceRuleOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${this.namespaceRulePath(params)}/regenerateKeys`,
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  // ------------------------------------------------------------ NotificationHubs

  /** `POST .../namespaces/{namespaceName}/checkNotificationHubAvailability` */
  async notificationHubsCheckNotificationHubAvailability(
    body: CheckAvailabilityParameters,
    params: NamespaceOptions,
    options: RequestOptions = {}
  ): Promise<CheckAvailabilityResult> {
    return this.request<CheckAvailabilityResult>(
      "POST",
      `${this.namespacePath(params)}/checkNotificationHubAvailability`,
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/notificationHubs` */
  async notificationHubsList(
    params: NamespaceOptions,
    options: RequestOptions = {}
  ): Promise<NotificationHubListResult> {
    return this.request<NotificationHubListResult>(
      "GET",
      `${this.namespacePath(params)}/notificationHubs`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../notificationHubs/{notificationHubName}` */
  async notificationHubsDelete(
    params: NotificationHubOptions,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.hubPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../notificationHubs/{notificationHubName}` */
  async notificationHubsGet(
    params: NotificationHubOptions,
    options: RequestOptions = {}
  ): Promise<NotificationHubResource> {
    return this.request<NotificationHubResource>(
      "GET",
      this.hubPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../notificationHubs/{notificationHubName}` */
  async notificationHubsPatch(
    body: NotificationHubPatchParameters,
    params: NotificationHubOptions,
    options: RequestOptions = {}
  ): Promise<NotificationHubResource> {
    return this.request<NotificationHubResource>(
      "PATCH",
      this.hubPath(params),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../notificationHubs/{notificationHubName}` */
  async notificationHubsCreateOrUpdate(
    body: NotificationHubCreateOrUpdateParameters,
    params: NotificationHubOptions,
    options: RequestOptions = {}
  ): Promise<NotificationHubResource> {
    return this.request<NotificationHubResource>(
      "PUT",
      this.hubPath(params),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../notificationHubs/{notificationHubName}/AuthorizationRules` */
  async notificationHubsListAuthorizationRules(
    params: NotificationHubOptions,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${this.hubPath(params)}/AuthorizationRules`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}` */
  async notificationHubsDeleteAuthorizationRule(
    params: NotificationHubRuleOptions,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.hubRulePath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}` */
  async notificationHubsGetAuthorizationRule(
    params: NotificationHubRuleOptions,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "GET",
      this.hubRulePath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}` */
  async notificationHubsCreateOrUpdateAuthorizationRule(
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    params: NotificationHubRuleOptions,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      this.hubRulePath(params),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/listKeys` */
  async notificationHubsListKeys(
    params: NotificationHubRuleOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${this.hubRulePath(params)}/listKeys`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys` */
  async notificationHubsRegenerateKeys(
    body: PolicykeyResource,
    params: NotificationHubRuleOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${this.hubRulePath(params)}/regenerateKeys`,
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../notificationHubs/{notificationHubName}/debugsend` */
  async notificationHubsDebugSend(
    body: DebugSendParameters,
    params: NotificationHubOptions,
    options: RequestOptions = {}
  ): Promise<DebugSendResponse> {
    return this.request<DebugSendResponse>(
      "POST",
      `${this.hubPath(params)}/debugsend`,
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../notificationHubs/{notificationHubName}/pnsCredentials` */
  async notificationHubsGetPnsCredentials(
    params: NotificationHubOptions,
    options: RequestOptions = {}
  ): Promise<PnsCredentialsResource> {
    return this.request<PnsCredentialsResource>(
      "POST",
      `${this.hubPath(params)}/pnsCredentials`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  // ----------------------------------------------------------------- Path helpers

  private namespaceCollectionPath(params: ResourceGroupOptions): string {
    return `/subscriptions/${this.subscription(params.subscriptionId)}/resourceGroups/${encodePathSegment(
      "resourceGroupName",
      params.resourceGroupName
    )}/providers/Microsoft.NotificationHubs/namespaces`;
  }

  private namespacePath(params: NamespaceOptions): string {
    return `${this.namespaceCollectionPath(params)}/${encodePathSegment(
      "namespaceName",
      params.namespaceName
    )}`;
  }

  private namespaceRulePath(params: NamespaceRuleOptions): string {
    return `${this.namespacePath(params)}/AuthorizationRules/${encodePathSegment(
      "authorizationRuleName",
      params.authorizationRuleName
    )}`;
  }

  private hubPath(params: NotificationHubOptions): string {
    return `${this.namespacePath(params)}/notificationHubs/${encodePathSegment(
      "notificationHubName",
      params.notificationHubName
    )}`;
  }

  private hubRulePath(params: NotificationHubRuleOptions): string {
    return `${this.hubPath(params)}/AuthorizationRules/${encodePathSegment(
      "authorizationRuleName",
      params.authorizationRuleName
    )}`;
  }

  // -------------------------------------------------------------------- Transport

  private async bearerToken(): Promise<string | undefined> {
    if (this.tokenCache !== null) {
      return this.tokenCache.get();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    path: string,
    search: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, search);
    const payload =
      body === undefined
        ? undefined
        : assertPayloadBudget(JSON.stringify(sanitizeJson(body)), this.maxPayloadChars);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      // A caller abort is final: never start (or restart) a request for it.
      if (isAborted(options.signal)) {
        throw abortError();
      }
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
        const token = await this.bearerToken();
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.tokenCache?.invalidate();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = describeFailure(parsed);
        const summary = detail.length > 0 ? `: ${detail}` : "";
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}${summary}`, this.knownSecrets()),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (error instanceof SecurityError) {
          throw error;
        }
        // Only timeouts and network faults are retried; a caller abort is not.
        if (isAborted(options.signal)) {
          throw error instanceof Error ? error : abortError();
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
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
