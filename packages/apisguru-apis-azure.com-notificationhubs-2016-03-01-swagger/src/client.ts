/**
 * Zero-dependency TypeScript SDK for the Azure Notification Hubs Management API
 * (`apisguru-apis-azure.com-notificationhubs-2016-03-01-swagger`).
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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}",
    operationId: "Namespaces_Patch",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}",
    operationId: "Namespaces_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules",
    operationId: "Namespaces_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_DeleteAuthorizationRule",
  },
  {
    method: "GET",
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "Namespaces_RegenerateKeys",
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
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules",
    operationId: "NotificationHubs_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "NotificationHubs_DeleteAuthorizationRule",
  },
  {
    method: "GET",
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "NotificationHubs_RegenerateKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/pnsCredentials",
    operationId: "NotificationHubs_GetPnsCredentials",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Access rights carried by a shared access authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** SKU name of a notification hub namespace. */
export type SkuName = "Free" | "Basic" | "Standard";

/** Namespace flavour reported by the resource provider. */
export type NamespaceType = "Messaging" | "NotificationHub";

/** The Sku description for a namespace. */
export interface Sku {
  readonly name: SkuName;
  readonly capacity?: number;
  readonly family?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of a namespace. */
export interface NamespaceProperties {
  readonly createdAt?: string;
  readonly critical?: boolean;
  readonly enabled?: boolean;
  readonly name?: string;
  readonly namespaceType?: NamespaceType;
  readonly provisioningState?: string;
  readonly region?: string;
  readonly scaleUnit?: string;
  readonly serviceBusEndpoint?: string;
  readonly status?: string;
  readonly subscriptionId?: string;
}

/** Description of a Namespace resource. */
export interface NamespaceResource extends Resource {
  readonly properties?: NamespaceProperties;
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

/** The response of the List Namespace operation. */
export interface NamespaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NamespaceResource[];
}

/** Parameters supplied to the Check Name Availability operation. */
export interface CheckAvailabilityParameters {
  readonly id?: string;
  readonly isAvailiable?: boolean;
  readonly location: string;
  readonly name: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Description of a CheckAvailability resource. */
export interface CheckAvailabilityResult extends Resource {
  readonly isAvailiable?: boolean;
}

/** Shared access authorization rule properties. */
export interface SharedAccessAuthorizationRuleProperties {
  readonly rights?: readonly AccessRights[];
}

/** Description of a Namespace AuthorizationRule. */
export interface SharedAccessAuthorizationRuleResource extends Resource {
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** Parameters supplied to the CreateOrUpdate AuthorizationRule operation. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters extends Resource {
  readonly properties: SharedAccessAuthorizationRuleProperties;
}

/** The response of the List AuthorizationRules operation. */
export interface SharedAccessAuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SharedAccessAuthorizationRuleResource[];
}

/** Namespace/NotificationHub connection string bundle. */
export interface ResourceListKeys {
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Namespace/NotificationHub regenerate keys request. */
export interface PolicykeyResource {
  readonly policyKey?: string;
}

/** Description of a NotificationHub AdmCredential. */
export interface AdmCredentialProperties {
  readonly authTokenUrl?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
}

/** Description of a NotificationHub AdmCredential wrapper. */
export interface AdmCredential {
  readonly properties?: AdmCredentialProperties;
}

/** Description of a NotificationHub ApnsCredential. */
export interface ApnsCredentialProperties {
  readonly apnsCertificate?: string;
  readonly certificateKey?: string;
  readonly endpoint?: string;
  readonly thumbprint?: string;
}

/** Description of a NotificationHub ApnsCredential wrapper. */
export interface ApnsCredential {
  readonly properties?: ApnsCredentialProperties;
}

/** Description of a NotificationHub BaiduCredential. */
export interface BaiduCredentialProperties {
  readonly baiduApiKey?: string;
  readonly baiduEndPoint?: string;
  readonly baiduSecretKey?: string;
}

/** Description of a NotificationHub BaiduCredential wrapper. */
export interface BaiduCredential {
  readonly properties?: BaiduCredentialProperties;
}

/** Description of a NotificationHub GcmCredential. */
export interface GcmCredentialProperties {
  readonly gcmEndpoint?: string;
  readonly googleApiKey?: string;
}

/** Description of a NotificationHub GcmCredential wrapper. */
export interface GcmCredential {
  readonly properties?: GcmCredentialProperties;
}

/** Description of a NotificationHub MpnsCredential. */
export interface MpnsCredentialProperties {
  readonly certificateKey?: string;
  readonly mpnsCertificate?: string;
  readonly thumbprint?: string;
}

/** Description of a NotificationHub MpnsCredential wrapper. */
export interface MpnsCredential {
  readonly properties?: MpnsCredentialProperties;
}

/** Description of a NotificationHub WnsCredential. */
export interface WnsCredentialProperties {
  readonly packageSid?: string;
  readonly secretKey?: string;
  readonly windowsLiveEndpoint?: string;
}

/** Description of a NotificationHub WnsCredential wrapper. */
export interface WnsCredential {
  readonly properties?: WnsCredentialProperties;
}

/** NotificationHub properties. */
export interface NotificationHubProperties {
  readonly admCredential?: AdmCredential;
  readonly apnsCredential?: ApnsCredential;
  readonly authorizationRules?: readonly SharedAccessAuthorizationRuleProperties[];
  readonly baiduCredential?: BaiduCredential;
  readonly gcmCredential?: GcmCredential;
  readonly mpnsCredential?: MpnsCredential;
  readonly name?: string;
  readonly registrationTtl?: string;
  readonly wnsCredential?: WnsCredential;
}

/** Parameters supplied to the CreateOrUpdate NotificationHub operation. */
export interface NotificationHubCreateOrUpdateParameters extends Resource {
  readonly properties: NotificationHubProperties;
}

/** Description of a NotificationHub Resource. */
export interface NotificationHubResource extends Resource {
  readonly properties?: NotificationHubProperties;
}

/** The response of the List NotificationHub operation. */
export interface NotificationHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly NotificationHubResource[];
}

/** Description of NotificationHub PNS credentials. */
export interface PnsCredentialsProperties {
  readonly admCredential?: AdmCredential;
  readonly apnsCredential?: ApnsCredential;
  readonly baiduCredential?: BaiduCredential;
  readonly gcmCredential?: GcmCredential;
  readonly mpnsCredential?: MpnsCredential;
  readonly wnsCredential?: WnsCredential;
}

/** Description of a NotificationHub PNS Credentials resource. */
export interface PnsCredentialsResource extends Resource {
  readonly properties?: PnsCredentialsProperties;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Azure subscription id used for `{subscriptionId}` path parameters. */
  subscriptionId?: string;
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
  /** Maximum accepted response body size in bytes (default 8 MiB). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  readonly subscriptionId?: string;
}

/** Parameters identifying one namespace. */
export interface NamespaceParams {
  readonly resourceGroupName: string;
  readonly namespaceName: string;
}

/** Parameters identifying one namespace authorization rule. */
export interface NamespaceAuthorizationRuleParams extends NamespaceParams {
  readonly authorizationRuleName: string;
}

/** Parameters identifying one notification hub. */
export interface NotificationHubParams extends NamespaceParams {
  readonly notificationHubName: string;
}

/** Parameters identifying one notification hub authorization rule. */
export interface NotificationHubAuthorizationRuleParams extends NotificationHubParams {
  readonly authorizationRuleName: string;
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
const DEFAULT_API_VERSION = "2016-03-01";
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs";
const NAMESPACE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}";
const HUB_PATH = `${NAMESPACE_PATH}/notificationHubs/{notificationHubName}`;
const NAMESPACE_RULE_PATH = `${NAMESPACE_PATH}/AuthorizationRules/{authorizationRuleName}`;
const HUB_RULE_PATH = `${HUB_PATH}/AuthorizationRules/{authorizationRuleName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;
const TOKEN_PATTERN = /bearer\s+[^\s"',;]+/gi;
const MAX_DECODE_ROUNDS = 3;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function isUnsafePathText(text: string): boolean {
  return (
    text.includes("..") ||
    text.includes("/") ||
    text.includes("\\") ||
    CONTROL_CHARS.test(text) ||
    ENCODED_TRAVERSAL.test(text)
  );
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (isUnsafePathText(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  let layer = raw;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(layer);
    } catch {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    if (decoded === layer) {
      break;
    }
    if (isUnsafePathText(decoded)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    layer = decoded;
  }
  return encodeURIComponent(raw);
}

/** Deeply copy a JSON-ish value dropping prototype-polluting keys. */
function sanitizePayload(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry));
  }
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizePayload(source[key]);
    }
    return clean;
  }
  return value;
}

function redact(text: string): string {
  return text.replace(TOKEN_PATTERN, "Bearer [redacted]");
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
 * Typed client for the Azure Notification Hubs Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const namespaces = await client.listAllNamespaces();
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
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? DEFAULT_BASE_URL;
    let parsedBase: URL | null = null;
    try {
      parsedBase = new URL(rawBase);
    } catch {
      parsedBase = null;
    }
    if (parsedBase && (parsedBase.username || parsedBase.password)) {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = rawBase;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key] ?? (key === "subscriptionId" ? this.subscriptionId : undefined);
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../checkNamespaceAvailability` — check namespace name availability. */
  async checkNamespaceAvailability(
    body: CheckAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckAvailabilityResult> {
    return this.request<CheckAvailabilityResult>(
      "POST",
      `${SUBSCRIPTION_ROOT}/checkNamespaceAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET .../Microsoft.NotificationHubs/namespaces` — list every namespace in the subscription. */
  async listAllNamespaces(options: RequestOptions = {}): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>("GET", `${SUBSCRIPTION_ROOT}/namespaces`, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../namespaces` — list namespaces in a resource group. */
  async listNamespaces(resourceGroupName: string, options: RequestOptions = {}): Promise<NamespaceListResult> {
    return this.request<NamespaceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces",
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}` — get one namespace. */
  async getNamespace(params: NamespaceParams, options: RequestOptions = {}): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("GET", NAMESPACE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../namespaces/{namespaceName}` — create or update one namespace. */
  async createOrUpdateNamespace(
    params: NamespaceParams,
    body: NamespaceCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("PUT", NAMESPACE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../namespaces/{namespaceName}` — patch one namespace. */
  async patchNamespace(
    params: NamespaceParams,
    body: NamespacePatchParameters,
    options: RequestOptions = {}
  ): Promise<NamespaceResource> {
    return this.request<NamespaceResource>("PATCH", NAMESPACE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../namespaces/{namespaceName}` — delete one namespace. */
  async deleteNamespace(params: NamespaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", NAMESPACE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` — list namespace authorization rules. */
  async listNamespaceAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${NAMESPACE_PATH}/AuthorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` — get one namespace authorization rule. */
  async getNamespaceAuthorizationRule(
    params: NamespaceAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "GET",
      NAMESPACE_RULE_PATH,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` — create or update a namespace authorization rule. */
  async createOrUpdateNamespaceAuthorizationRule(
    params: NamespaceAuthorizationRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>(
      "PUT",
      NAMESPACE_RULE_PATH,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` — delete a namespace authorization rule. */
  async deleteNamespaceAuthorizationRule(
    params: NamespaceAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", NAMESPACE_RULE_PATH, { ...params }, undefined, options);
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/listKeys` — list namespace keys. */
  async listNamespaceKeys(
    params: NamespaceAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${NAMESPACE_RULE_PATH}/listKeys`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/regenerateKeys` — regenerate namespace keys. */
  async regenerateNamespaceKeys(
    params: NamespaceAuthorizationRuleParams,
    body: PolicykeyResource,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${NAMESPACE_RULE_PATH}/regenerateKeys`,
      { ...params },
      body,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/checkNotificationHubAvailability` — check hub name availability. */
  async checkNotificationHubAvailability(
    params: NamespaceParams,
    body: CheckAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckAvailabilityResult> {
    return this.request<CheckAvailabilityResult>(
      "POST",
      `${NAMESPACE_PATH}/checkNotificationHubAvailability`,
      { ...params },
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/notificationHubs` — list hubs in a namespace. */
  async listNotificationHubs(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<NotificationHubListResult> {
    return this.request<NotificationHubListResult>(
      "GET",
      `${NAMESPACE_PATH}/notificationHubs`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../notificationHubs/{notificationHubName}` — get one hub. */
  async getNotificationHub(
    params: NotificationHubParams,
    options: RequestOptions = {}
  ): Promise<NotificationHubResource> {
    return this.request<NotificationHubResource>("GET", HUB_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../notificationHubs/{notificationHubName}` — create or update one hub. */
  async createOrUpdateNotificationHub(
    params: NotificationHubParams,
    body: NotificationHubCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<NotificationHubResource> {
    return this.request<NotificationHubResource>("PUT", HUB_PATH, { ...params }, body, options);
  }

  /** `DELETE .../notificationHubs/{notificationHubName}` — delete one hub. */
  async deleteNotificationHub(params: NotificationHubParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", HUB_PATH, { ...params }, undefined, options);
  }

  /** `GET .../notificationHubs/{notificationHubName}/AuthorizationRules` — list hub authorization rules. */
  async listNotificationHubAuthorizationRules(
    params: NotificationHubParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleListResult> {
    return this.request<SharedAccessAuthorizationRuleListResult>(
      "GET",
      `${HUB_PATH}/AuthorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}`. */
  async getNotificationHubAuthorizationRule(
    params: NotificationHubAuthorizationRuleParams,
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

  /** `PUT .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}`. */
  async createOrUpdateNotificationHubAuthorizationRule(
    params: NotificationHubAuthorizationRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SharedAccessAuthorizationRuleResource> {
    return this.request<SharedAccessAuthorizationRuleResource>("PUT", HUB_RULE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}`. */
  async deleteNotificationHubAuthorizationRule(
    params: NotificationHubAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", HUB_RULE_PATH, { ...params }, undefined, options);
  }

  /** `POST .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/listKeys`. */
  async listNotificationHubKeys(
    params: NotificationHubAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${HUB_RULE_PATH}/listKeys`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async regenerateNotificationHubKeys(
    params: NotificationHubAuthorizationRuleParams,
    body: PolicykeyResource,
    options: RequestOptions = {}
  ): Promise<ResourceListKeys> {
    return this.request<ResourceListKeys>(
      "POST",
      `${HUB_RULE_PATH}/regenerateKeys`,
      { ...params },
      body,
      options
    );
  }

  /** `POST .../notificationHubs/{notificationHubName}/pnsCredentials` — read PNS credentials. */
  async getPnsCredentials(
    params: NotificationHubParams,
    options: RequestOptions = {}
  ): Promise<PnsCredentialsResource> {
    return this.request<PnsCredentialsResource>(
      "POST",
      `${HUB_PATH}/pnsCredentials`,
      { ...params },
      undefined,
      options
    );
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      return source;
    }
    if (this.pendingToken === null) {
      this.pendingToken = (async (): Promise<string | undefined> => {
        try {
          return await source();
        } finally {
          this.pendingToken = null;
        }
      })();
    }
    return this.pendingToken;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async readBody(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    const text = await response.text();
    if (text.length > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    return text;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(
      pathTemplate,
      { subscriptionId: options.subscriptionId, ...pathParams },
      { "api-version": options.apiVersion ?? this.apiVersion }
    );
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await this.readBody(response);
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${pathTemplate}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(error instanceof Error ? redact(error.message) : "Request failed");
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
