/**
 * Zero-dependency TypeScript SDK for the Azure API Management notification,
 * recipient user and recipient email REST APIs.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
/** Collection of publisher notifications. */
export const NOTIFICATIONS_PATH = `${SERVICE_ROOT}/notifications`;
/** A single publisher notification. */
export const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/{notificationName}`;
/** Users subscribed to a notification. */
export const RECIPIENT_USERS_PATH = `${NOTIFICATION_PATH}/recipientUsers`;
/** One user subscribed to a notification. */
export const RECIPIENT_USER_PATH = `${RECIPIENT_USERS_PATH}/{userId}`;
/** Emails subscribed to a notification. */
export const RECIPIENT_EMAILS_PATH = `${NOTIFICATION_PATH}/recipientEmails`;
/** One email subscribed to a notification. */
export const RECIPIENT_EMAIL_PATH = `${RECIPIENT_EMAILS_PATH}/{email}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: NOTIFICATIONS_PATH, operationId: "Notification_ListByService" },
  { method: "GET", path: NOTIFICATION_PATH, operationId: "Notification_Get" },
  { method: "PUT", path: NOTIFICATION_PATH, operationId: "Notification_CreateOrUpdate" },
  { method: "GET", path: RECIPIENT_USERS_PATH, operationId: "NotificationRecipientUser_ListByNotification" },
  { method: "HEAD", path: RECIPIENT_USER_PATH, operationId: "NotificationRecipientUser_CheckEntityExists" },
  { method: "PUT", path: RECIPIENT_USER_PATH, operationId: "NotificationRecipientUser_CreateOrUpdate" },
  { method: "DELETE", path: RECIPIENT_USER_PATH, operationId: "NotificationRecipientUser_Delete" },
  { method: "GET", path: RECIPIENT_EMAILS_PATH, operationId: "NotificationRecipientEmail_ListByNotification" },
  { method: "HEAD", path: RECIPIENT_EMAIL_PATH, operationId: "NotificationRecipientEmail_CheckEntityExists" },
  { method: "PUT", path: RECIPIENT_EMAIL_PATH, operationId: "NotificationRecipientEmail_CreateOrUpdate" },
  { method: "DELETE", path: RECIPIENT_EMAIL_PATH, operationId: "NotificationRecipientEmail_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object returned by the management plane. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Address of the API Management service instance. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Service scope plus the notification name. */
export interface NotificationScope extends ServiceScope {
  notificationName: string;
}

/** Notification scope plus the recipient user id. */
export interface RecipientUserScope extends NotificationScope {
  userId: string;
}

/** Notification scope plus the recipient email address. */
export interface RecipientEmailScope extends NotificationScope {
  email: string;
}

/** OData paging options accepted by the list operations. */
export interface ListOptions {
  top?: number;
  skip?: number;
}

/** Publisher notification resource. */
export interface NotificationContract extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  properties?: JsonObject;
}

/** Paged collection of notifications. */
export interface NotificationCollection extends JsonObject {
  value?: NotificationContract[];
  nextLink?: string;
  count?: number;
}

/** Recipient user resource. */
export interface RecipientUserContract extends JsonObject {
  id?: string;
  userId?: string;
}

/** Paged collection of recipient users. */
export interface RecipientUserCollection extends JsonObject {
  value?: RecipientUserContract[];
  nextLink?: string;
  count?: number;
}

/** Recipient email resource. */
export interface RecipientEmailContract extends JsonObject {
  id?: string;
  email?: string;
}

/** Paged collection of recipient emails. */
export interface RecipientEmailCollection extends JsonObject {
  value?: RecipientEmailContract[];
  nextLink?: string;
  count?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Management API version, default `2023-05-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
  ifMatch?: string;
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
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function serviceParams(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function notificationParams(scope: NotificationScope): Record<string, string> {
  return { ...serviceParams(scope), notificationName: scope.notificationName };
}

function recipientUserParams(scope: RecipientUserScope): Record<string, string> {
  return { ...notificationParams(scope), userId: scope.userId };
}

function recipientEmailParams(scope: RecipientEmailScope): Record<string, string> {
  return { ...notificationParams(scope), email: scope.email };
}

function listQuery(list: ListOptions): Record<string, QueryValue> {
  return { top: list.top, skip: list.skip };
}

interface RawResponse {
  readonly status: number;
  readonly data: unknown;
}

/**
 * Typed client for the Azure API Management notification APIs.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const notifications = await client.listNotifications({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Expand `{name}` placeholders in a path template. */
  expand(template: string, params: Record<string, string>): string {
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match: string, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /notifications` - lists notifications of the service instance. */
  async listNotifications(
    scope: ServiceScope,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<NotificationCollection> {
    const res = await this.call("GET", NOTIFICATIONS_PATH, serviceParams(scope), listQuery(list), undefined, options);
    return res.data as NotificationCollection;
  }

  /** `GET /notifications/{notificationName}` - details of one notification. */
  async getNotification(scope: NotificationScope, options: RequestOptions = {}): Promise<NotificationContract> {
    const res = await this.call("GET", NOTIFICATION_PATH, notificationParams(scope), {}, undefined, options);
    return res.data as NotificationContract;
  }

  /** `PUT /notifications/{notificationName}` - create or update a notification. */
  async createOrUpdateNotification(
    scope: NotificationScope,
    body: NotificationContract = {},
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    const res = await this.call("PUT", NOTIFICATION_PATH, notificationParams(scope), {}, body, options);
    return res.data as NotificationContract;
  }

  /** `GET /notifications/{notificationName}/recipientUsers` - subscribed users. */
  async listNotificationRecipientUsers(
    scope: NotificationScope,
    options: RequestOptions = {}
  ): Promise<RecipientUserCollection> {
    const res = await this.call("GET", RECIPIENT_USERS_PATH, notificationParams(scope), {}, undefined, options);
    return res.data as RecipientUserCollection;
  }

  /** `HEAD /notifications/{notificationName}/recipientUsers/{userId}` - existence probe. */
  async checkNotificationRecipientUserExists(
    scope: RecipientUserScope,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.exists("HEAD", RECIPIENT_USER_PATH, recipientUserParams(scope), options);
  }

  /** `PUT /notifications/{notificationName}/recipientUsers/{userId}` - subscribe a user. */
  async addNotificationRecipientUser(
    scope: RecipientUserScope,
    options: RequestOptions = {}
  ): Promise<RecipientUserContract> {
    const res = await this.call("PUT", RECIPIENT_USER_PATH, recipientUserParams(scope), {}, undefined, options);
    return res.data as RecipientUserContract;
  }

  /** `DELETE /notifications/{notificationName}/recipientUsers/{userId}` - unsubscribe a user. */
  async removeNotificationRecipientUser(
    scope: RecipientUserScope,
    options: RequestOptions = {}
  ): Promise<number> {
    const res = await this.call("DELETE", RECIPIENT_USER_PATH, recipientUserParams(scope), {}, undefined, options);
    return res.status;
  }

  /** `GET /notifications/{notificationName}/recipientEmails` - subscribed emails. */
  async listNotificationRecipientEmails(
    scope: NotificationScope,
    options: RequestOptions = {}
  ): Promise<RecipientEmailCollection> {
    const res = await this.call("GET", RECIPIENT_EMAILS_PATH, notificationParams(scope), {}, undefined, options);
    return res.data as RecipientEmailCollection;
  }

  /** `HEAD /notifications/{notificationName}/recipientEmails/{email}` - existence probe. */
  async checkNotificationRecipientEmailExists(
    scope: RecipientEmailScope,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.exists("HEAD", RECIPIENT_EMAIL_PATH, recipientEmailParams(scope), options);
  }

  /** `PUT /notifications/{notificationName}/recipientEmails/{email}` - subscribe an email. */
  async addNotificationRecipientEmail(
    scope: RecipientEmailScope,
    options: RequestOptions = {}
  ): Promise<RecipientEmailContract> {
    const res = await this.call("PUT", RECIPIENT_EMAIL_PATH, recipientEmailParams(scope), {}, undefined, options);
    return res.data as RecipientEmailContract;
  }

  /** `DELETE /notifications/{notificationName}/recipientEmails/{email}` - unsubscribe an email. */
  async removeNotificationRecipientEmail(
    scope: RecipientEmailScope,
    options: RequestOptions = {}
  ): Promise<number> {
    const res = await this.call("DELETE", RECIPIENT_EMAIL_PATH, recipientEmailParams(scope), {}, undefined, options);
    return res.status;
  }

  /** Run a HEAD probe; a 404 response means the entity does not exist. */
  private async exists(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    options: RequestOptions
  ): Promise<boolean> {
    try {
      const res = await this.call(method, template, pathParams, {}, undefined, options);
      return res.status === 204 || res.status === 200;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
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

  private async call(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(this.expand(template, pathParams), query);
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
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
          return { status: response.status, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
