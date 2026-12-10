/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * Notification / Recipient resource provider (api-version 2022-09-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form Azure payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link NotificationClient}. */
export interface NotificationClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response that is not explicitly tolerated. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://management.azure.com";

export const DEFAULT_API_VERSION = "2022-09-01-preview";

const SVC =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const NOTIFICATION = `${SVC}/notifications/{notificationName}`;

const RECIPIENT_USER = `${NOTIFICATION}/recipientUsers/{userId}`;

const RECIPIENT_EMAIL = `${NOTIFICATION}/recipientEmails/{email}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${SVC}/notifications`,
    operationId: "Notification_ListByService",
  },
  { method: "GET", path: NOTIFICATION, operationId: "Notification_Get" },
  { method: "PUT", path: NOTIFICATION, operationId: "Notification_CreateOrUpdate" },
  {
    method: "GET",
    path: `${NOTIFICATION}/recipientUsers`,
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
    path: `${NOTIFICATION}/recipientEmails`,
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

/** Scope of every operation: the API Management service resource. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}

/** Scope of a single notification. */
export interface NotificationScope extends ServiceScope {
  notificationName: string;
  ifMatch?: string;
}

/** Scope of a notification recipient user. */
export interface RecipientUserScope extends NotificationScope {
  userId: string;
}

/** Scope of a notification recipient email. */
export interface RecipientEmailScope extends NotificationScope {
  email: string;
}

/** Paging parameters accepted by the notification collection endpoint. */
export interface ListOptions {
  top?: number;
  skip?: number;
  options?: RequestOptions;
}

export interface NotificationContract extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  properties?: JsonObject;
}

export interface NotificationCollection extends JsonObject {
  value?: NotificationContract[];
  nextLink?: string;
  count?: number;
}

export interface RecipientUserContract extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  properties?: JsonObject;
}

export interface RecipientUserCollection extends JsonObject {
  value?: RecipientUserContract[];
  nextLink?: string;
  count?: number;
}

export interface RecipientEmailContract extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  properties?: JsonObject;
}

export interface RecipientEmailCollection extends JsonObject {
  value?: RecipientEmailContract[];
  nextLink?: string;
  count?: number;
}

export interface ErrorResponse extends JsonObject {
  error?: {
    code?: string;
    message?: string;
  };
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fill(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value.includes("..")) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

interface RawResponse {
  status: number;
  data: unknown;
}

/**
 * Client for the Azure API Management notification and recipient APIs.
 *
 * All transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a one-liner.
 */
export class NotificationClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: NotificationClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a filled-in resource path plus query parameters to an absolute URL. */
  buildUrl(path: string, query: Record<string, string> = {}): string {
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Refusing to build a URL from a non-relative resource path");
    }
    const base = new URL(this.baseUrl);
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    return url.toString();
  }

  private query(scope: ServiceScope, extra: Record<string, number | undefined> = {}): Record<string, string> {
    const out: Record<string, string> = { "api-version": scope.apiVersion ?? this.apiVersion };
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined) {
        out[key] = String(value);
      }
    }
    return out;
  }

  private serviceParams(scope: ServiceScope): Record<string, string> {
    return {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    };
  }

  private notificationParams(scope: NotificationScope): Record<string, string> {
    return { ...this.serviceParams(scope), notificationName: scope.notificationName };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, string>,
    body: JsonObject | undefined,
    headers: Record<string, string> | undefined,
    options: RequestOptions | undefined
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown = new Error(`Request failed: ${method} ${path}`);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const requestHeaders = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries({ ...headers, ...options?.headers })) {
          if (value !== undefined) {
            requestHeaders.set(key, value);
          }
        }
        const response = await this.fetchImpl(url, {
          method,
          headers: requestHeaders,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const data = parseBody(text);
        if (response.ok) {
          return { status: response.status, data };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApiManagementError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          data
        );
      } catch (error) {
        if (error instanceof ApiManagementError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private async head(
    path: string,
    query: Record<string, string>,
    options?: RequestOptions
  ): Promise<boolean> {
    try {
      await this.send("HEAD", path, query, undefined, undefined, options);
      return true;
    } catch (error) {
      if (error instanceof ApiManagementError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /** Lists a collection of notification properties defined within a service instance. */
  async listNotifications(scope: ServiceScope, list: ListOptions = {}): Promise<NotificationCollection> {
    const { data } = await this.send(
      "GET",
      fill(`${SVC}/notifications`, this.serviceParams(scope)),
      this.query(scope, { "$top": list.top, "$skip": list.skip }),
      undefined,
      undefined,
      list.options
    );
    return data as NotificationCollection;
  }

  /** Gets the details of the notification specified by its identifier. */
  async getNotification(
    scope: NotificationScope,
    options?: RequestOptions
  ): Promise<NotificationContract> {
    const { data } = await this.send(
      "GET",
      fill(NOTIFICATION, this.notificationParams(scope)),
      this.query(scope),
      undefined,
      undefined,
      options
    );
    return data as NotificationContract;
  }

  /** Creates or updates the API Management publisher notification. */
  async createOrUpdateNotification(
    scope: NotificationScope,
    options?: RequestOptions
  ): Promise<NotificationContract> {
    const headers = scope.ifMatch === undefined ? undefined : { "If-Match": scope.ifMatch };
    const { data } = await this.send(
      "PUT",
      fill(NOTIFICATION, this.notificationParams(scope)),
      this.query(scope),
      {},
      headers,
      options
    );
    return data as NotificationContract;
  }

  /** Lists the recipient users subscribed to a notification. */
  async listNotificationRecipientUsers(
    scope: NotificationScope,
    options?: RequestOptions
  ): Promise<RecipientUserCollection> {
    const { data } = await this.send(
      "GET",
      fill(`${NOTIFICATION}/recipientUsers`, this.notificationParams(scope)),
      this.query(scope),
      undefined,
      undefined,
      options
    );
    return data as RecipientUserCollection;
  }

  /** Determines whether a user is subscribed to a notification. */
  checkNotificationRecipientUserExists(scope: RecipientUserScope, options?: RequestOptions): Promise<boolean> {
    return this.head(
      fill(RECIPIENT_USER, { ...this.notificationParams(scope), userId: scope.userId }),
      this.query(scope),
      options
    );
  }

  /** Adds an API Management user to the recipient list of a notification. */
  async addNotificationRecipientUser(
    scope: RecipientUserScope,
    options?: RequestOptions
  ): Promise<RecipientUserContract> {
    const { data } = await this.send(
      "PUT",
      fill(RECIPIENT_USER, { ...this.notificationParams(scope), userId: scope.userId }),
      this.query(scope),
      {},
      undefined,
      options
    );
    return data as RecipientUserContract;
  }

  /** Removes an API Management user from the recipient list of a notification. */
  async removeNotificationRecipientUser(
    scope: RecipientUserScope,
    options?: RequestOptions
  ): Promise<void> {
    await this.send(
      "DELETE",
      fill(RECIPIENT_USER, { ...this.notificationParams(scope), userId: scope.userId }),
      this.query(scope),
      undefined,
      undefined,
      options
    );
  }

  /** Lists the recipient emails subscribed to a notification. */
  async listNotificationRecipientEmails(
    scope: NotificationScope,
    options?: RequestOptions
  ): Promise<RecipientEmailCollection> {
    const { data } = await this.send(
      "GET",
      fill(`${NOTIFICATION}/recipientEmails`, this.notificationParams(scope)),
      this.query(scope),
      undefined,
      undefined,
      options
    );
    return data as RecipientEmailCollection;
  }

  /** Determines whether an email address is subscribed to a notification. */
  checkNotificationRecipientEmailExists(
    scope: RecipientEmailScope,
    options?: RequestOptions
  ): Promise<boolean> {
    return this.head(
      fill(RECIPIENT_EMAIL, { ...this.notificationParams(scope), email: scope.email }),
      this.query(scope),
      options
    );
  }

  /** Adds an email address to the recipient list of a notification. */
  async addNotificationRecipientEmail(
    scope: RecipientEmailScope,
    options?: RequestOptions
  ): Promise<RecipientEmailContract> {
    const { data } = await this.send(
      "PUT",
      fill(RECIPIENT_EMAIL, { ...this.notificationParams(scope), email: scope.email }),
      this.query(scope),
      {},
      undefined,
      options
    );
    return data as RecipientEmailContract;
  }

  /** Removes an email address from the recipient list of a notification. */
  async removeNotificationRecipientEmail(
    scope: RecipientEmailScope,
    options?: RequestOptions
  ): Promise<void> {
    await this.send(
      "DELETE",
      fill(RECIPIENT_EMAIL, { ...this.notificationParams(scope), email: scope.email }),
      this.query(scope),
      undefined,
      undefined,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: NotificationClientConfig = {}): NotificationClient {
  return new NotificationClient(config);
}
