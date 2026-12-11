/**
 * Zero-dependency TypeScript SDK for the Azure API Management notification
 * APIs (api-version 2023-03-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface NotificationContract {
  id?: string;
  type?: string;
  name?: string;
  properties?: {
    title?: string;
    description?: string;
  };
}

export interface RecipientUserContract {
  id?: string;
  type?: string;
  name?: string;
  properties?: {
    userId?: string;
  };
}

export interface RecipientEmailContract {
  id?: string;
  type?: string;
  name?: string;
  properties?: {
    email?: string;
  };
}

export interface Collection<TItem> {
  value?: TItem[];
  nextLink?: string;
  count?: number;
}

export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface NotificationScope extends ServiceScope {
  notificationName: string;
}

export interface RecipientUserScope extends NotificationScope {
  userId: string;
}

export interface RecipientEmailScope extends NotificationScope {
  email: string;
}

export interface ListOptions {
  top?: number;
  skip?: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATIONS = `${SERVICE_PREFIX}/notifications`;
const NOTIFICATION = `${NOTIFICATIONS}/{notificationName}`;
const RECIPIENT_USERS = `${NOTIFICATION}/recipientUsers`;
const RECIPIENT_USER = `${RECIPIENT_USERS}/{userId}`;
const RECIPIENT_EMAILS = `${NOTIFICATION}/recipientEmails`;
const RECIPIENT_EMAIL = `${RECIPIENT_EMAILS}/{email}`;

export const SDK_ENDPOINTS: SdkEndpoint[] = [
  { method: "GET", path: NOTIFICATIONS, operationId: "Notification_ListByService" },
  { method: "GET", path: NOTIFICATION, operationId: "Notification_Get" },
  { method: "PUT", path: NOTIFICATION, operationId: "Notification_CreateOrUpdate" },
  {
    method: "GET",
    path: RECIPIENT_USERS,
    operationId: "NotificationRecipientUser_ListByNotification",
  },
  {
    method: "HEAD",
    path: RECIPIENT_USER,
    operationId: "NotificationRecipientUser_CheckEntityExists",
  },
  {
    method: "PUT",
    path: RECIPIENT_USER,
    operationId: "NotificationRecipientUser_CreateOrUpdate",
  },
  { method: "DELETE", path: RECIPIENT_USER, operationId: "NotificationRecipientUser_Delete" },
  {
    method: "GET",
    path: RECIPIENT_EMAILS,
    operationId: "NotificationRecipientEmail_ListByNotification",
  },
  {
    method: "HEAD",
    path: RECIPIENT_EMAIL,
    operationId: "NotificationRecipientEmail_CheckEntityExists",
  },
  {
    method: "PUT",
    path: RECIPIENT_EMAIL,
    operationId: "NotificationRecipientEmail_CreateOrUpdate",
  },
  { method: "DELETE", path: RECIPIENT_EMAIL, operationId: "NotificationRecipientEmail_Delete" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-03-01-preview";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | undefined>
): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RawResult {
  status: number;
  ok: boolean;
  body: unknown;
}

export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<RawResult> {
    const url = buildUrl(this.baseUrl, path, { "api-version": this.apiVersion, ...query });
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.accessToken) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
      }
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return { status: response.status, ok: true, body: parsed };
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

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const result = await this.send(method, path, query, body, extraHeaders);
    return result.body as T;
  }

  private async exists(path: string): Promise<boolean> {
    try {
      const result = await this.send("HEAD", path, {});
      return result.status === 204 || result.ok;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /** Notification_ListByService: list publisher notifications. */
  async listNotifications(
    scope: ServiceScope,
    options: ListOptions = {}
  ): Promise<Collection<NotificationContract>> {
    return this.json<Collection<NotificationContract>>(
      "GET",
      expandPath(NOTIFICATIONS, { ...scope }),
      { $top: options.top, $skip: options.skip }
    );
  }

  /** Notification_Get: read a single publisher notification. */
  async getNotification(scope: NotificationScope): Promise<NotificationContract> {
    return this.json<NotificationContract>("GET", expandPath(NOTIFICATION, { ...scope }), {});
  }

  /** Notification_CreateOrUpdate: create or update a publisher notification. */
  async createOrUpdateNotification(
    scope: NotificationScope,
    options: { ifMatch?: string } = {}
  ): Promise<NotificationContract> {
    return this.json<NotificationContract>(
      "PUT",
      expandPath(NOTIFICATION, { ...scope }),
      {},
      undefined,
      options.ifMatch === undefined ? {} : { "If-Match": options.ifMatch }
    );
  }

  /** NotificationRecipientUser_ListByNotification: list subscribed recipient users. */
  async listNotificationRecipientUsers(
    scope: NotificationScope
  ): Promise<Collection<RecipientUserContract>> {
    return this.json<Collection<RecipientUserContract>>(
      "GET",
      expandPath(RECIPIENT_USERS, { ...scope }),
      {}
    );
  }

  /** NotificationRecipientUser_CheckEntityExists: is the user subscribed? */
  async checkNotificationRecipientUserExists(scope: RecipientUserScope): Promise<boolean> {
    return this.exists(expandPath(RECIPIENT_USER, { ...scope }));
  }

  /** NotificationRecipientUser_CreateOrUpdate: subscribe a user. */
  async createOrUpdateNotificationRecipientUser(
    scope: RecipientUserScope
  ): Promise<RecipientUserContract> {
    return this.json<RecipientUserContract>("PUT", expandPath(RECIPIENT_USER, { ...scope }), {});
  }

  /** NotificationRecipientUser_Delete: unsubscribe a user. */
  async deleteNotificationRecipientUser(scope: RecipientUserScope): Promise<void> {
    await this.send("DELETE", expandPath(RECIPIENT_USER, { ...scope }), {});
  }

  /** NotificationRecipientEmail_ListByNotification: list subscribed recipient emails. */
  async listNotificationRecipientEmails(
    scope: NotificationScope
  ): Promise<Collection<RecipientEmailContract>> {
    return this.json<Collection<RecipientEmailContract>>(
      "GET",
      expandPath(RECIPIENT_EMAILS, { ...scope }),
      {}
    );
  }

  /** NotificationRecipientEmail_CheckEntityExists: is the email subscribed? */
  async checkNotificationRecipientEmailExists(scope: RecipientEmailScope): Promise<boolean> {
    return this.exists(expandPath(RECIPIENT_EMAIL, { ...scope }));
  }

  /** NotificationRecipientEmail_CreateOrUpdate: subscribe an email. */
  async createOrUpdateNotificationRecipientEmail(
    scope: RecipientEmailScope
  ): Promise<RecipientEmailContract> {
    return this.json<RecipientEmailContract>("PUT", expandPath(RECIPIENT_EMAIL, { ...scope }), {});
  }

  /** NotificationRecipientEmail_Delete: unsubscribe an email. */
  async deleteNotificationRecipientEmail(scope: RecipientEmailScope): Promise<void> {
    await this.send("DELETE", expandPath(RECIPIENT_EMAIL, { ...scope }), {});
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
