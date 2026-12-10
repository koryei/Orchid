/**
 * Zero-dependency TypeScript SDK for the Azure API Management Notifications API
 * (`apisguru-apis-azure.com-apimanagement-apimnotifications-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${COLLECTION}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const NOTIFICATIONS = `${SERVICE}/notifications`;
const NOTIFICATION = `${NOTIFICATIONS}/{notificationName}`;
const RECIPIENT_EMAILS = `${NOTIFICATION}/recipientEmails`;
const RECIPIENT_EMAIL = `${RECIPIENT_EMAILS}/{email}`;
const RECIPIENT_USERS = `${NOTIFICATION}/recipientUsers`;
const RECIPIENT_USER = `${RECIPIENT_USERS}/{userId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: NOTIFICATIONS, operationId: "Notification_ListByService" },
  { method: "GET", path: NOTIFICATION, operationId: "Notification_Get" },
  { method: "PUT", path: NOTIFICATION, operationId: "Notification_CreateOrUpdate" },
  { method: "GET", path: RECIPIENT_EMAILS, operationId: "NotificationRecipientEmail_ListByNotification" },
  { method: "DELETE", path: RECIPIENT_EMAIL, operationId: "NotificationRecipientEmail_Delete" },
  { method: "HEAD", path: RECIPIENT_EMAIL, operationId: "NotificationRecipientEmail_CheckEntityExists" },
  { method: "PUT", path: RECIPIENT_EMAIL, operationId: "NotificationRecipientEmail_CreateOrUpdate" },
  { method: "GET", path: RECIPIENT_USERS, operationId: "NotificationRecipientUser_ListByNotification" },
  { method: "DELETE", path: RECIPIENT_USER, operationId: "NotificationRecipientUser_Delete" },
  { method: "HEAD", path: RECIPIENT_USER, operationId: "NotificationRecipientUser_CheckEntityExists" },
  { method: "PUT", path: RECIPIENT_USER, operationId: "NotificationRecipientUser_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by every API Management resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The fixed set of notification names supported by the service. */
export const NOTIFICATION_NAMES = [
  "RequestPublisherNotificationMessage",
  "PurchasePublisherNotificationMessage",
  "NewApplicationNotificationMessage",
  "BCC",
  "NewIssuePublisherNotificationMessage",
  "AccountClosedPublisher",
  "QuotaLimitApproachingPublisherNotificationMessage",
] as const;

/** Notification name identifier. */
export type NotificationName = (typeof NOTIFICATION_NAMES)[number];

/** Notification parameter contract. */
export interface RecipientsContractProperties {
  /** List of Emails subscribed for the notification. */
  readonly emails?: readonly string[];
  /** List of Users subscribed for the notification. */
  readonly users?: readonly string[];
}

/** Notification contract properties. */
export interface NotificationContractProperties {
  /** Description of the Notification. */
  readonly description?: string;
  /** Recipient parameters of the notification. */
  readonly recipients?: RecipientsContractProperties;
  /** Title of the Notification. */
  readonly title: string;
}

/** Notification details. */
export interface NotificationContract extends Resource {
  readonly properties?: NotificationContractProperties;
}

/** Paged Notification list representation. */
export interface NotificationCollection {
  readonly nextLink?: string;
  readonly value?: readonly NotificationContract[];
}

/** Recipient Email contract properties. */
export interface RecipientEmailContractProperties {
  /** User Email subscribed to notification. */
  readonly email?: string;
}

/** Recipient Email details. */
export interface RecipientEmailContract extends Resource {
  readonly properties?: RecipientEmailContractProperties;
}

/** Paged Recipient Email list representation. */
export interface RecipientEmailCollection {
  readonly nextLink?: string;
  readonly value?: readonly RecipientEmailContract[];
}

/** Recipient User contract properties. */
export interface RecipientUserContractProperties {
  /** API Management UserId subscribed to notification. */
  readonly userId?: string;
}

/** Recipient User details. */
export interface RecipientUserContract extends Resource {
  readonly properties?: RecipientUserContractProperties;
}

/** Paged Recipient User list representation. */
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
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Result of a request that returns no body. */
export interface EmptyResult {
  readonly status: number;
  readonly etag: string | null;
}

/** Result of a HEAD existence check. */
export interface EntityTagResult {
  readonly exists: boolean;
  readonly etag: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  /** Aborts the call when signalled. */
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters of the `Notification_ListByService` operation. */
export interface ListNotificationsParams extends ServiceParams {
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters identifying a single Notification entity. */
export interface NotificationParams extends ServiceParams {
  /** Notification name identifier. */
  readonly notificationName: NotificationName;
}

/** Parameters of the `Notification_CreateOrUpdate` operation. */
export interface CreateOrUpdateNotificationParams extends NotificationParams {
  /** ETag of the entity, required only when updating an existing entity. */
  readonly ifMatch?: string;
}

/** Parameters identifying a Notification recipient email. */
export interface RecipientEmailParams extends NotificationParams {
  /** Email identifier. */
  readonly email: string;
}

/** Parameters identifying a Notification recipient user. */
export interface RecipientUserParams extends NotificationParams {
  /** User identifier, unique in the API Management service instance. */
  readonly userId: string;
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
const DEFAULT_API_VERSION = "2019-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const USER_ID_MAX_LENGTH = 80;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NOTIFICATION_NAME_SET = new Set<string>(NOTIFICATION_NAMES);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
}

function notificationSegment(value: string): string {
  if (!NOTIFICATION_NAME_SET.has(value)) {
    throw new Error(`Invalid notificationName: ${value}`);
  }
  return encodeURIComponent(value);
}

function emailSegment(value: string): string {
  if (value.length === 0 || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid email: ${value}`);
  }
  return encodeURIComponent(value);
}

function userSegment(value: string): string {
  if (value.length === 0 || value.length > USER_ID_MAX_LENGTH || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid userId: ${value}`);
  }
  return encodeURIComponent(value);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
 * Typed client for the Azure API Management Notifications API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listNotifications({ subscriptionId, resourceGroupName, serviceName });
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Concrete path of the notifications collection for the given service. */
  notificationsPath(params: ServiceParams): string {
    return NOTIFICATIONS.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of a single notification entity. */
  notificationPath(params: NotificationParams): string {
    return `${this.notificationsPath(params)}/${notificationSegment(params.notificationName)}`;
  }

  /** Concrete path of the recipient email collection of a notification. */
  recipientEmailsPath(params: NotificationParams): string {
    return `${this.notificationPath(params)}/recipientEmails`;
  }

  /** Concrete path of a single recipient email entity. */
  recipientEmailPath(params: RecipientEmailParams): string {
    return `${this.recipientEmailsPath(params)}/${emailSegment(params.email)}`;
  }

  /** Concrete path of the recipient user collection of a notification. */
  recipientUsersPath(params: NotificationParams): string {
    return `${this.notificationPath(params)}/recipientUsers`;
  }

  /** Concrete path of a single recipient user entity. */
  recipientUserPath(params: RecipientUserParams): string {
    return `${this.recipientUsersPath(params)}/${userSegment(params.userId)}`;
  }

  /** `GET .../notifications` — lists the notifications of a service instance. */
  async listNotifications(
    params: ListNotificationsParams,
    options: RequestOptions = {}
  ): Promise<NotificationCollection> {
    return this.request<NotificationCollection>("GET", this.notificationsPath(params), options, {
      $top: params.top,
      $skip: params.skip,
    });
  }

  /** `GET .../notifications/{notificationName}` — gets one notification. */
  async getNotification(
    params: NotificationParams,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>("GET", this.notificationPath(params), options);
  }

  /** `PUT .../notifications/{notificationName}` — creates or updates a notification. */
  async createOrUpdateNotification(
    params: CreateOrUpdateNotificationParams,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>(
      "PUT",
      this.notificationPath(params),
      options,
      undefined,
      undefined,
      params.ifMatch
    );
  }

  /** `GET .../notifications/{notificationName}/recipientEmails` */
  async listNotificationRecipientEmails(
    params: NotificationParams,
    options: RequestOptions = {}
  ): Promise<RecipientEmailCollection> {
    return this.request<RecipientEmailCollection>("GET", this.recipientEmailsPath(params), options);
  }

  /** `DELETE .../notifications/{notificationName}/recipientEmails/{email}` */
  async deleteNotificationRecipientEmail(
    params: RecipientEmailParams,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.requestEmpty("DELETE", this.recipientEmailPath(params), options);
  }

  /** `HEAD .../notifications/{notificationName}/recipientEmails/{email}` */
  async checkNotificationRecipientEmailExists(
    params: RecipientEmailParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.exists("HEAD", this.recipientEmailPath(params), options);
  }

  /** `PUT .../notifications/{notificationName}/recipientEmails/{email}` */
  async createOrUpdateNotificationRecipientEmail(
    params: RecipientEmailParams,
    options: RequestOptions = {}
  ): Promise<RecipientEmailContract> {
    return this.request<RecipientEmailContract>("PUT", this.recipientEmailPath(params), options);
  }

  /** `GET .../notifications/{notificationName}/recipientUsers` */
  async listNotificationRecipientUsers(
    params: NotificationParams,
    options: RequestOptions = {}
  ): Promise<RecipientUserCollection> {
    return this.request<RecipientUserCollection>("GET", this.recipientUsersPath(params), options);
  }

  /** `DELETE .../notifications/{notificationName}/recipientUsers/{userId}` */
  async deleteNotificationRecipientUser(
    params: RecipientUserParams,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.requestEmpty("DELETE", this.recipientUserPath(params), options);
  }

  /** `HEAD .../notifications/{notificationName}/recipientUsers/{userId}` */
  async checkNotificationRecipientUserExists(
    params: RecipientUserParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.exists("HEAD", this.recipientUserPath(params), options);
  }

  /** `PUT .../notifications/{notificationName}/recipientUsers/{userId}` */
  async createOrUpdateNotificationRecipientUser(
    params: RecipientUserParams,
    options: RequestOptions = {}
  ): Promise<RecipientUserContract> {
    return this.request<RecipientUserContract>("PUT", this.recipientUserPath(params), options);
  }

  private queryOf(
    options: RequestOptions,
    extra?: Record<string, QueryValue>
  ): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion, ...extra };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    ifMatch?: string
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      }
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
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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
        if (options.signal?.aborted) {
          throw error;
        }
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

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    query?: Record<string, QueryValue>,
    body?: unknown,
    ifMatch?: string
  ): Promise<T> {
    const response = await this.send(method, path, this.queryOf(options, query), options, body, ifMatch);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestEmpty(
    method: string,
    path: string,
    options: RequestOptions
  ): Promise<EmptyResult> {
    const response = await this.send(method, path, this.queryOf(options), options);
    await response.text();
    return { status: response.status, etag: response.headers.get("ETag") };
  }

  private async exists(
    method: string,
    path: string,
    options: RequestOptions
  ): Promise<EntityTagResult> {
    try {
      const response = await this.send(method, path, this.queryOf(options), options);
      await response.text();
      return { exists: true, etag: response.headers.get("ETag") };
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return { exists: false, etag: null };
      }
      throw error;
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
