/**
 * Zero-dependency TypeScript SDK for the Azure NotificationHubs Resource Provider
 * (`apisguru-apis-azure.com-notificationhubs-2014-09-01-swagger`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces",
    operationId: "Namespaces_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}",
    operationId: "Namespaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}",
    operationId: "Namespaces_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}",
    operationId: "Namespaces_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules",
    operationId: "Namespaces_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_DeleteAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys",
    operationId: "Namespaces_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/checkNotificationHubAvailability",
    operationId: "NotificationHubs_CheckAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs",
    operationId: "NotificationHubs_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}",
    operationId: "NotificationHubs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}",
    operationId: "NotificationHubs_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}",
    operationId: "NotificationHubs_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules",
    operationId: "NotificationHubs_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "NotificationHubs_DeleteAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "NotificationHubs_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "NotificationHubs_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/listKeys",
    operationId: "NotificationHubs_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/pnsCredentials",
    operationId: "NotificationHubs_GetPnsCredentials",
  },
  { method: "GET", path: "/{operationStatusLink}", operationId: "Namespaces_GetLongRunningOperationStatus" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object as accepted by Azure Resource Manager. */
export type JsonObject = Record<string, unknown>;

/** Access right of a shared access authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** Namespace type discriminator. */
export type NamespaceType = "Messaging" | "NotificationHub";

/** Parameters supplied to the check availability operations. */
export interface CheckAvailabilityParameters {
  readonly name: string;
  readonly location?: string;
  readonly isAvailiable?: boolean;
  readonly tags?: Record<string, string>;
}

/** Result of a check availability operation. */
export interface CheckAvailabilityResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly isAvailiable?: boolean;
  readonly tags?: Record<string, string>;
}

/** Namespace properties. */
export interface NamespaceProperties {
  readonly name?: string;
  readonly region?: string;
  readonly status?: string;
  readonly createdAt?: string;
  readonly critical?: boolean;
  readonly enabled?: boolean;
  readonly namespaceType?: NamespaceType;
  readonly provisioningState?: string;
  readonly scaleUnit?: string;
  readonly serviceBusEndpoint?: string;
  readonly subscriptionId?: string;
}

/** Description of a namespace resource. */
export interface NamespaceResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: NamespaceProperties;
}

/** The response of the list namespace operations. */
export interface NamespaceListResult {
  readonly value?: readonly NamespaceResource[];
  readonly nextLink?: string;
}

/** Parameters supplied to the create or update namespace operation. */
export interface NamespaceCreateOrUpdateParameters {
  readonly location: string;
  readonly properties: NamespaceProperties;
  readonly tags?: Record<string, string>;
}

/** Shared access authorization rule properties. */
export interface SharedAccessAuthorizationRuleProperties {
  readonly claimType?: string;
  readonly claimValue?: string;
  readonly createdTime?: string;
  readonly keyName?: string;
  readonly modifiedTime?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly revision?: number;
  readonly rights?: readonly AccessRights[];
}

/** Description of a namespace authorization rule. */
export interface SharedAccessAuthorizationRuleResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** The response of the list authorization rules operation. */
export interface SharedAccessAuthorizationRuleListResult {
  readonly value?: readonly SharedAccessAuthorizationRuleResource[];
  readonly nextLink?: string;
}

/** Parameters supplied to the create or update authorization rule operations. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters {
  readonly properties: SharedAccessAuthorizationRuleProperties;
  readonly location?: string;
  readonly name?: string;
}

/** Namespace/NotificationHub connection strings. */
export interface ResourceListKeys {
  readonly primaryConnectionString?: string;
  readonly secondaryConnectionString?: string;
}

/** Description of a NotificationHub credential payload. */
export interface NotificationHubCredential<T> {
  readonly properties?: T;
}

/** APNS credential properties. */
export interface ApnsCredentialProperties {
  readonly apnsCertificate?: string;
  readonly certificateKey?: string;
  readonly endpoint?: string;
  readonly thumbprint?: string;
}

/** GCM credential properties. */
export interface GcmCredentialProperties {
  readonly gcmEndpoint?: string;
  readonly googleApiKey?: string;
}

/** WNS credential properties. */
export interface WnsCredentialProperties {
  readonly packageSid?: string;
  readonly secretKey?: string;
  readonly windowsLiveEndpoint?: string;
}

/** MPNS credential properties. */
export interface MpnsCredentialProperties {
  readonly certificateKey?: string;
  readonly mpnsCertificate?: string;
  readonly thumbprint?: string;
}

/** ADM credential properties. */
export interface AdmCredentialProperties {
  readonly authTokenUrl?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
}

/** Baidu credential properties. */
export interface BaiduCredentialProperties {
  readonly baiduApiKey?: string;
  readonly baiduEndPoint?: string;
  readonly baiduSecretKey?: string;
}

/** NotificationHub properties. */
export interface NotificationHubProperties {
  readonly name?: string;
  readonly registrationTtl?: string;
  readonly authorizationRules?: readonly SharedAccessAuthorizationRuleProperties[];
  readonly apnsCredential?: NotificationHubCredential<ApnsCredentialProperties>;
  readonly wnsCredential?: NotificationHubCredential<WnsCredentialProperties>;
  readonly gcmCredential?: NotificationHubCredential<GcmCredentialProperties>;
  readonly mpnsCredential?: NotificationHubCredential<MpnsCredentialProperties>;
  readonly admCredential?: NotificationHubCredential<AdmCredentialProperties>;
  readonly baiduCredential?: NotificationHubCredential<BaiduCredentialProperties>;
}

/** Description of a NotificationHub resource. */
export interface NotificationHubResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: NotificationHubProperties;
}

/** The response of the list NotificationHub operation. */
export interface NotificationHubListResult {
  readonly value?: readonly NotificationHubResource[];
  readonly nextLink?: string;
}

/** Parameters supplied to the create or update NotificationHub operation. */
export interface NotificationHubCreateOrUpdateParameters {
  readonly location: string;
  readonly properties: NotificationHubProperties;
  readonly tags?: Record<string, string>;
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

/** Path parameters shared by the subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters addressing a namespace by resource group. */
export interface NamespaceParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters addressing one namespace. */
export interface NamespaceNameParams extends NamespaceParams {
  namespaceName: string;
}

/** Path parameters addressing one namespace authorization rule. */
export interface NamespaceRuleParams extends NamespaceNameParams {
  authorizationRuleName: string;
}

/** Path parameters addressing one notification hub. */
export interface NotificationHubParams extends NamespaceNameParams {
  notificationHubName: string;
}

/** Path parameters addressing one notification hub authorization rule. */
export interface NotificationHubRuleParams extends NotificationHubParams {
  authorizationRuleName: string;
}

/** Options accepted by the long-running operation status poller. */
export interface OperationStatusParams {
  operationStatusLink: string;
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
const NS_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}";
const HUB_ROOT = `${NS_ROOT}/notificationHubs/{notificationHubName}`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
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
 * Typed client for the Azure NotificationHubs Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const namespaces = await client.namespacesListAll({ subscriptionId });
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

  /** Build a URL for a known endpoint path (absolute http(s) targets allowed). */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const absolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(path);
    const url = absolute ? new URL(path) : new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (!absolute && url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../checkNamespaceAvailability` — is the namespace name available? */
  async namespacesCheckAvailability(
    params: SubscriptionParams & { body: CheckAvailabilityParameters },
    options: RequestOptions = {}
  ): Promise<CheckAvailabilityResource> {
    return this.request<CheckAvailabilityResource>(
      "POST",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.NotificationHubs/checkNamespaceAvailability",
      this.version(params),
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/namespaces` */
  async namespacesListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>(
      "GET",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.NotificationHubs/namespaces`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces` */
  async namespacesList(params: NamespaceParams, options: RequestOptions = {}): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>(
      "GET",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}` +
        `/resourceGroups/${segment(params.resourceGroupName, "resourceGroupName")}` +
        "/providers/Microsoft.NotificationHubs/namespaces",
      this.version(params),
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}` */
  async namespacesGet(params: NamespaceNameParams, options: RequestOptions = {}): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("GET", this.nsPath(params), this.version(params), undefined, options);
  }

  /** `PUT .../namespaces/{namespaceName}` */
  async namespacesCreateOrUpdate(
    params: NamespaceNameParams & { body: NamespaceCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>(
      "PUT",
      this.nsPath(params),
      this.version(params),
      params.body,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}` */
  async namespacesDelete(
    params: NamespaceNameParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.nsPath(params), this.version(params), undefined, options);
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules` */
  async namespacesListAuthorizationRules(
    params: NamespaceNameParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "POST",
      `${this.nsPath(params)}/AuthorizationRules`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}` */
  async namespacesGetAuthorizationRule(
    params: NamespaceRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "POST",
      this.nsRulePath(params),
      this.version(params),
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}` */
  async namespacesCreateOrUpdateAuthorizationRule(
    params: NamespaceRuleParams & { body: SharedAccessAuthorizationRuleCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      this.nsRulePath(params),
      this.version(params),
      params.body,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}` */
  async namespacesDeleteAuthorizationRule(
    params: NamespaceRuleParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.nsRulePath(params), this.version(params), undefined, options);
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys` */
  async namespacesListKeys(
    params: NamespaceRuleParams,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${this.nsRulePath(params)}/listKeys`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/checkNotificationHubAvailability` */
  async notificationHubsCheckAvailability(
    params: NamespaceNameParams & { body: CheckAvailabilityParameters },
    options: RequestOptions = {}
  ): Promise<CheckAvailabilityResource> {
    return this.request<CheckAvailabilityResource>(
      "POST",
      `${this.nsPath(params)}/checkNotificationHubAvailability`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/notificationHubs` */
  async notificationHubsList(
    params: NamespaceNameParams,
    options: RequestOptions = {}
  ): Promise<NotificationHubListResult> {
    return this.request<NotificationHubListResult>(
      "GET",
      `${this.nsPath(params)}/notificationHubs`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `GET .../notificationHubs/{notificationHubName}` */
  async notificationHubsGet(
    params: NotificationHubParams,
    options: RequestOptions = {}
  ): Promise<NotificationHubResource> {
    return this.request<NotificationHubResource>("GET", this.hubPath(params), this.version(params), undefined, options);
  }

  /** `PUT .../notificationHubs/{notificationHubName}` */
  async notificationHubsCreateOrUpdate(
    params: NotificationHubParams & { body: NotificationHubCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<NotificationHubResource> {
    return this.request<NotificationHubResource>(
      "PUT",
      this.hubPath(params),
      this.version(params),
      params.body,
      options
    );
  }

  /** `DELETE .../notificationHubs/{notificationHubName}` */
  async notificationHubsDelete(
    params: NotificationHubParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.hubPath(params), this.version(params), undefined, options);
  }

  /** `POST .../notificationHubs/{notificationHubName}/AuthorizationRules` */
  async notificationHubsListAuthorizationRules(
    params: NotificationHubParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "POST",
      `${this.hubPath(params)}/AuthorizationRules`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}` */
  async notificationHubsGetAuthorizationRule(
    params: NotificationHubRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "POST",
      this.hubRulePath(params),
      this.version(params),
      undefined,
      options
    );
  }

  /** `PUT .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}` */
  async notificationHubsCreateOrUpdateAuthorizationRule(
    params: NotificationHubRuleParams & { body: SharedAccessAuthorizationRuleCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      this.hubRulePath(params),
      this.version(params),
      params.body,
      options
    );
  }

  /** `DELETE .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}` */
  async notificationHubsDeleteAuthorizationRule(
    params: NotificationHubRuleParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.hubRulePath(params), this.version(params), undefined, options);
  }

  /** `POST .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/listKeys` */
  async notificationHubsListKeys(
    params: NotificationHubRuleParams,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${this.hubRulePath(params)}/listKeys`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../notificationHubs/{notificationHubName}/pnsCredentials` */
  async notificationHubsGetPnsCredentials(
    params: NotificationHubParams,
    options: RequestOptions = {}
  ): Promise<NotificationHubResource> {
    return this.request<NotificationHubResource>(
      "POST",
      `${this.hubPath(params)}/pnsCredentials`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `GET /{operationStatusLink}` — poll the status of an asynchronous operation. */
  async namespacesGetLongRunningOperationStatus(
    params: OperationStatusParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    if (params.operationStatusLink.length === 0) {
      throw new Error("Missing required path parameter: operationStatusLink");
    }
    return this.request<unknown>("GET", params.operationStatusLink, {}, undefined, options);
  }

  private version(params: { apiVersion?: string }): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private nsPath(params: NamespaceNameParams): string {
    return (
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${segment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.NotificationHubs/namespaces/${segment(params.namespaceName, "namespaceName")}`
    );
  }

  private nsRulePath(params: NamespaceRuleParams): string {
    return `${this.nsPath(params)}/AuthorizationRules/${segment(params.authorizationRuleName, "authorizationRuleName")}`;
  }

  private hubPath(params: NotificationHubParams): string {
    return `${this.nsPath(params)}/notificationHubs/${segment(params.notificationHubName, "notificationHubName")}`;
  }

  private hubRulePath(params: NotificationHubRuleParams): string {
    return `${this.hubPath(params)}/AuthorizationRules/${segment(params.authorizationRuleName, "authorizationRuleName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const label = url.pathname;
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${label}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${label}`);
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
