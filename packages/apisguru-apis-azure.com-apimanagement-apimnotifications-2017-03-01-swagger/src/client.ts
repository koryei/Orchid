/**
 * Zero-dependency TypeScript SDK for the Azure API Management Notifications
 * REST API (2017-03-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export interface RecipientsContractProperties {
  emails?: string[];
  users?: string[];
}

export interface NotificationContractProperties {
  description?: string;
  recipients?: RecipientsContractProperties;
  title: string;
}

export interface NotificationContract extends Resource {
  properties?: NotificationContractProperties;
}

export interface NotificationCollection {
  nextLink?: string;
  value?: NotificationContract[];
}

export interface RecipientEmailContractProperties {
  email?: string;
}

export interface RecipientEmailContract extends Resource {
  properties?: RecipientEmailContractProperties;
}

export interface RecipientEmailCollection {
  nextLink?: string;
  value?: RecipientEmailContract[];
}

export interface RecipientUsersContractProperties {
  userId?: string;
}

export interface RecipientUserContract extends Resource {
  properties?: RecipientUsersContractProperties;
}

export interface RecipientUserCollection {
  nextLink?: string;
  value?: RecipientUserContract[];
}

export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}

export interface ErrorBodyContract {
  code?: string;
  message?: string;
  details?: ErrorFieldContract[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface NotificationScope extends SubscriptionScope {
  notificationName: NotificationName;
}

export interface RecipientEmailScope extends NotificationScope {
  email: string;
}

export interface RecipientUserScope extends NotificationScope {
  uid: string;
}

export interface ListNotificationsParams extends SubscriptionScope {
  top?: number;
  skip?: number;
}

export interface CreateOrUpdateNotificationParams extends NotificationScope {
  body?: NotificationContractProperties;
}

export interface EntityTagResult {
  etag: string | null;
}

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

export const NOTIFICATION_NAMES = [
  "RequestPublisherNotificationMessage",
  "PurchasePublisherNotificationMessage",
  "NewApplicationNotificationMessage",
  "BCC",
  "NewIssuePublisherNotificationMessage",
  "AccountClosedPublisher",
  "QuotaLimitApproachingPublisherNotificationMessage",
] as const;

export type NotificationName = (typeof NOTIFICATION_NAMES)[number];

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATIONS_BASE = `${SERVICE_BASE}/notifications`;
const NOTIFICATION_BASE = `${NOTIFICATIONS_BASE}/{notificationName}`;
const RECIPIENT_EMAILS_BASE = `${NOTIFICATION_BASE}/recipientEmails`;
const RECIPIENT_EMAIL_BASE = `${RECIPIENT_EMAILS_BASE}/{email}`;
const RECIPIENT_USERS_BASE = `${NOTIFICATION_BASE}/recipientUsers`;
const RECIPIENT_USER_BASE = `${RECIPIENT_USERS_BASE}/{uid}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: NOTIFICATIONS_BASE, operationId: "Notification_ListByService" },
  { method: "GET", path: NOTIFICATION_BASE, operationId: "Notification_Get" },
  { method: "PUT", path: NOTIFICATION_BASE, operationId: "Notification_CreateOrUpdate" },
  {
    method: "GET",
    path: RECIPIENT_EMAILS_BASE,
    operationId: "NotificationRecipientEmail_ListByNotification",
  },
  {
    method: "DELETE",
    path: RECIPIENT_EMAIL_BASE,
    operationId: "NotificationRecipientEmail_Delete",
  },
  { method: "HEAD", path: RECIPIENT_EMAIL_BASE, operationId: "NotificationRecipientEmail_Get" },
  {
    method: "PUT",
    path: RECIPIENT_EMAIL_BASE,
    operationId: "NotificationRecipientEmail_CreateOrUpdate",
  },
  {
    method: "GET",
    path: RECIPIENT_USERS_BASE,
    operationId: "NotificationRecipientUser_ListByNotification",
  },
  {
    method: "DELETE",
    path: RECIPIENT_USER_BASE,
    operationId: "NotificationRecipientUser_Delete",
  },
  { method: "HEAD", path: RECIPIENT_USER_BASE, operationId: "NotificationRecipientUser_Get" },
  {
    method: "PUT",
    path: RECIPIENT_USER_BASE,
    operationId: "NotificationRecipientUser_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";

const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const USER_ID_PATTERN = /^[^*#&+:<>?]+$/;

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function requireServiceName(value: string): string {
  const serviceName = requireValue("serviceName", value);
  if (serviceName.length > 50 || !SERVICE_NAME_PATTERN.test(serviceName)) {
    throw new Error(`serviceName does not match the required pattern: ${serviceName}`);
  }
  return serviceName;
}

function requireNotificationName(value: string): string {
  const notificationName = requireValue("notificationName", value);
  if (!(NOTIFICATION_NAMES as readonly string[]).includes(notificationName)) {
    throw new Error(`notificationName is not a known NotificationName value: ${notificationName}`);
  }
  return notificationName;
}

function requireUserId(value: string): string {
  const uid = requireValue("uid", value);
  if (uid.length > 256 || !USER_ID_PATTERN.test(uid)) {
    throw new Error(`uid does not match the required pattern: ${uid}`);
  }
  return uid;
}

function requireEmail(value: string): string {
  return requireValue("email", value);
}

function requireHeaderSafe(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${name} header value`);
  }
  return value;
}

function scopeParams(scope: SubscriptionScope): Record<string, string> {
  return {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
    serviceName: requireServiceName(scope.serviceName),
  };
}

function notificationParams(scope: NotificationScope): Record<string, string> {
  return { ...scopeParams(scope), notificationName: requireNotificationName(scope.notificationName) };
}

function emailParams(scope: RecipientEmailScope): Record<string, string> {
  return { ...notificationParams(scope), email: requireEmail(scope.email) };
}

function userParams(scope: RecipientUserScope): Record<string, string> {
  return { ...notificationParams(scope), uid: requireUserId(scope.uid) };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RawResult<T> {
  data: T;
  etag: string | null;
  status: number;
}

type QueryParams = Record<string, string | number | undefined>;

export class ApiManagementNotificationsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: QueryParams): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async send<T>(
    method: string,
    path: string,
    query: QueryParams,
    body?: unknown
  ): Promise<RawResult<T>> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, requireHeaderSafe(key, value));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const etag = response.headers.get("ETag");
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return { data: parsed as T, etag, status: response.status };
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    body?: unknown
  ): Promise<T> {
    const result = await this.send<T>(method, path, query, body);
    return result.data;
  }

  /** Lists a collection of properties defined within a service instance. */
  async listByService(params: ListNotificationsParams): Promise<NotificationCollection | undefined> {
    return this.request<NotificationCollection | undefined>("GET", buildPath(NOTIFICATIONS_BASE, scopeParams(params)), {
      $top: params.top,
      $skip: params.skip,
    });
  }

  /** Gets the details of the Notification specified by its identifier. */
  async get(params: NotificationScope): Promise<NotificationContract | undefined> {
    return this.request<NotificationContract | undefined>("GET", buildPath(NOTIFICATION_BASE, notificationParams(params)), {});
  }

  /** Updates a Notification. */
  async createOrUpdate(params: CreateOrUpdateNotificationParams): Promise<NotificationContract | undefined> {
    return this.request<NotificationContract | undefined>(
      "PUT",
      buildPath(NOTIFICATION_BASE, notificationParams(params)),
      {},
      params.body
    );
  }

  /** Gets the list of the Notification Recipient Emails subscribed to a notification. */
  async listRecipientEmails(params: NotificationScope): Promise<RecipientEmailCollection | undefined> {
    return this.request<RecipientEmailCollection | undefined>(
      "GET",
      buildPath(RECIPIENT_EMAILS_BASE, notificationParams(params)),
      {}
    );
  }

  /** Removes the email from the list of Notification. */
  async deleteRecipientEmail(params: RecipientEmailScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(RECIPIENT_EMAIL_BASE, emailParams(params)), {});
  }

  /** Determines if the Notification Recipient Email is subscribed to the notification. */
  async getRecipientEmail(params: RecipientEmailScope): Promise<EntityTagResult> {
    const result = await this.send<undefined>("HEAD", buildPath(RECIPIENT_EMAIL_BASE, emailParams(params)), {});
    return { etag: result.etag };
  }

  /** Adds the Email address to the list of Recipients for the Notification. */
  async createRecipientEmail(params: RecipientEmailScope): Promise<RecipientEmailContract | undefined> {
    return this.request<RecipientEmailContract | undefined>(
      "PUT",
      buildPath(RECIPIENT_EMAIL_BASE, emailParams(params)),
      {}
    );
  }

  /** Gets the list of the Notification Recipient Users subscribed to the notification. */
  async listRecipientUsers(params: NotificationScope): Promise<RecipientUserCollection | undefined> {
    return this.request<RecipientUserCollection | undefined>(
      "GET",
      buildPath(RECIPIENT_USERS_BASE, notificationParams(params)),
      {}
    );
  }

  /** Removes the API Management user from the list of Notification. */
  async deleteRecipientUser(params: RecipientUserScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(RECIPIENT_USER_BASE, userParams(params)), {});
  }

  /** Determines if the Notification Recipient User is subscribed to the notification. */
  async getRecipientUser(params: RecipientUserScope): Promise<EntityTagResult> {
    const result = await this.send<undefined>("HEAD", buildPath(RECIPIENT_USER_BASE, userParams(params)), {});
    return { etag: result.etag };
  }

  /** Adds the API Management User to the list of Recipients for the Notification. */
  async createRecipientUser(params: RecipientUserScope): Promise<RecipientUserContract | undefined> {
    return this.request<RecipientUserContract | undefined>(
      "PUT",
      buildPath(RECIPIENT_USER_BASE, userParams(params)),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementNotificationsClient {
  return new ApiManagementNotificationsClient(options);
}
