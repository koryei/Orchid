/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Notifications"
 * resource provider
 * (`apisguru-apis-azure.com-apimanagement-apimnotifications-2019-12-01-preview-swagger`).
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
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications",
    operationId: "Notification_ListByService",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}",
    operationId: "Notification_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}",
    operationId: "Notification_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails",
    operationId: "NotificationRecipientEmail_ListByNotification",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
    operationId: "NotificationRecipientEmail_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
    operationId: "NotificationRecipientEmail_CheckEntityExists",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
    operationId: "NotificationRecipientEmail_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers",
    operationId: "NotificationRecipientUser_ListByNotification",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
    operationId: "NotificationRecipientUser_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
    operationId: "NotificationRecipientUser_CheckEntityExists",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
    operationId: "NotificationRecipientUser_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Notification Name identifiers accepted by the service. */
export const NOTIFICATION_NAMES = [
  "RequestPublisherNotificationMessage",
  "PurchasePublisherNotificationMessage",
  "NewApplicationNotificationMessage",
  "BCC",
  "NewIssuePublisherNotificationMessage",
  "AccountClosedPublisher",
  "QuotaLimitApproachingPublisherNotificationMessage",
] as const;

/** Notification Name identifier. */
export type NotificationName = (typeof NOTIFICATION_NAMES)[number];

/** Notification parameter contract. */
export interface RecipientCollection {
  readonly emails?: readonly string[];
  readonly users?: readonly string[];
}

/** Notification contract properties. */
export interface NotificationContractProperties {
  readonly description?: string;
  readonly recipients?: RecipientCollection;
  readonly title: string;
}

/** Notification details. */
export interface NotificationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: NotificationContractProperties;
}

/** Paged notification list representation. */
export interface NotificationCollection {
  readonly nextLink?: string;
  readonly value?: readonly NotificationContract[];
}

/** Recipient email contract properties. */
export interface RecipientEmailContractProperties {
  readonly email?: string;
}

/** Recipient email details. */
export interface RecipientEmailContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: RecipientEmailContractProperties;
}

/** Paged recipient email list representation. */
export interface RecipientEmailCollection {
  readonly nextLink?: string;
  readonly value?: readonly RecipientEmailContract[];
}

/** Recipient user contract properties. */
export interface RecipientUserContractProperties {
  readonly userId?: string;
}

/** Recipient user details. */
export interface RecipientUserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: RecipientUserContractProperties;
}

/** Paged recipient user list representation. */
export interface RecipientUserCollection {
  readonly nextLink?: string;
  readonly value?: readonly RecipientUserContract[];
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Path parameters shared by every operation of this provider. */
export interface ServiceScopeParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Parameters scoped to one notification. */
export interface NotificationScopeParams extends ServiceScopeParams {
  /** Notification Name identifier. */
  notificationName: NotificationName | string;
}

/** Parameters for `NotificationRecipientEmail_Delete` / `_CheckEntityExists` / `_CreateOrUpdate`. */
export interface RecipientEmailParams extends NotificationScopeParams {
  /** Email identifier. */
  email: string;
}

/** Parameters for `NotificationRecipientUser_Delete` / `_CheckEntityExists` / `_CreateOrUpdate`. */
export interface RecipientUserParams extends NotificationScopeParams {
  /** User identifier, unique in the API Management service instance. */
  userId: string;
}

/** Parameters for `Notification_ListByService`. */
export interface ListByServiceParams extends ServiceScopeParams {
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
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
  signal?: AbortSignal;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATIONS_PATH = `${SERVICE_PATH}/notifications`;
const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/{notificationName}`;
const RECIPIENT_EMAILS_PATH = `${NOTIFICATION_PATH}/recipientEmails`;
const RECIPIENT_EMAIL_PATH = `${RECIPIENT_EMAILS_PATH}/{email}`;
const RECIPIENT_USERS_PATH = `${NOTIFICATION_PATH}/recipientUsers`;
const RECIPIENT_USER_PATH = `${RECIPIENT_USERS_PATH}/{userId}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure API Management Notifications provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.notificationListByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
      const value = pathParams[key];
      if (value === undefined) {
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

  /** `GET .../notifications` — lists notification properties of a service instance. */
  async notificationListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<NotificationCollection> {
    return this.request<NotificationCollection>(
      "GET",
      NOTIFICATIONS_PATH,
      this.servicePathParams(params),
      { $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `GET .../notifications/{notificationName}` — gets one notification by identifier. */
  async notificationGet(
    params: NotificationScopeParams,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>(
      "GET",
      NOTIFICATION_PATH,
      this.notificationPathParams(params),
      {},
      options
    );
  }

  /** `PUT .../notifications/{notificationName}` — create or update a publisher notification. */
  async notificationCreateOrUpdate(
    params: NotificationScopeParams,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>(
      "PUT",
      NOTIFICATION_PATH,
      this.notificationPathParams(params),
      {},
      options,
      ifMatch ? { "If-Match": ifMatch } : {}
    );
  }

  /** `GET .../notifications/{notificationName}/recipientEmails` — lists subscribed emails. */
  async notificationRecipientEmailListByNotification(
    params: NotificationScopeParams,
    options: RequestOptions = {}
  ): Promise<RecipientEmailCollection> {
    return this.request<RecipientEmailCollection>(
      "GET",
      RECIPIENT_EMAILS_PATH,
      this.notificationPathParams(params),
      {},
      options
    );
  }

  /** `DELETE .../recipientEmails/{email}` — removes an email from the notification list. */
  async notificationRecipientEmailDelete(
    params: RecipientEmailParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      RECIPIENT_EMAIL_PATH,
      this.recipientEmailPathParams(params),
      {},
      options
    );
  }

  /** `HEAD .../recipientEmails/{email}` — returns whether the email is subscribed. */
  async notificationRecipientEmailCheckEntityExists(
    params: RecipientEmailParams,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.requestExists(RECIPIENT_EMAIL_PATH, this.recipientEmailPathParams(params), options);
  }

  /** `PUT .../recipientEmails/{email}` — adds an email to the notification recipients. */
  async notificationRecipientEmailCreateOrUpdate(
    params: RecipientEmailParams,
    options: RequestOptions = {}
  ): Promise<RecipientEmailContract> {
    return this.request<RecipientEmailContract>(
      "PUT",
      RECIPIENT_EMAIL_PATH,
      this.recipientEmailPathParams(params),
      {},
      options
    );
  }

  /** `GET .../notifications/{notificationName}/recipientUsers` — lists subscribed users. */
  async notificationRecipientUserListByNotification(
    params: NotificationScopeParams,
    options: RequestOptions = {}
  ): Promise<RecipientUserCollection> {
    return this.request<RecipientUserCollection>(
      "GET",
      RECIPIENT_USERS_PATH,
      this.notificationPathParams(params),
      {},
      options
    );
  }

  /** `DELETE .../recipientUsers/{userId}` — removes a user from the notification list. */
  async notificationRecipientUserDelete(
    params: RecipientUserParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      RECIPIENT_USER_PATH,
      this.recipientUserPathParams(params),
      {},
      options
    );
  }

  /** `HEAD .../recipientUsers/{userId}` — returns whether the user is subscribed. */
  async notificationRecipientUserCheckEntityExists(
    params: RecipientUserParams,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.requestExists(RECIPIENT_USER_PATH, this.recipientUserPathParams(params), options);
  }

  /** `PUT .../recipientUsers/{userId}` — adds a user to the notification recipients. */
  async notificationRecipientUserCreateOrUpdate(
    params: RecipientUserParams,
    options: RequestOptions = {}
  ): Promise<RecipientUserContract> {
    return this.request<RecipientUserContract>(
      "PUT",
      RECIPIENT_USER_PATH,
      this.recipientUserPathParams(params),
      {},
      options
    );
  }

  private servicePathParams(params: ServiceScopeParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private notificationPathParams(params: NotificationScopeParams): Record<string, PathValue> {
    return { ...this.servicePathParams(params), notificationName: params.notificationName };
  }

  private recipientEmailPathParams(params: RecipientEmailParams): Record<string, PathValue> {
    return { ...this.notificationPathParams(params), email: params.email };
  }

  private recipientUserPathParams(params: RecipientUserParams): Record<string, PathValue> {
    return { ...this.notificationPathParams(params), userId: params.userId };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async requestExists(
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<boolean> {
    try {
      await this.request<unknown>("HEAD", pathTemplate, pathParams, {}, options);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
