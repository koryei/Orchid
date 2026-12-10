/**
 * Zero-dependency TypeScript SDK for the Azure API Management REST API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-18`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";

const NOTIFICATION_PATH = `${SERVICE_PATH}/notifications/{notificationName}`;
const RECIPIENT_USER_PATH = `${NOTIFICATION_PATH}/recipientUsers/{userId}`;
const RECIPIENT_EMAIL_PATH = `${NOTIFICATION_PATH}/recipientEmails/{email}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PATH}/notifications`, operationId: "Notification_ListByService" },
  { method: "GET", path: NOTIFICATION_PATH, operationId: "Notification_Get" },
  { method: "PUT", path: NOTIFICATION_PATH, operationId: "Notification_CreateOrUpdate" },
  { method: "GET", path: `${NOTIFICATION_PATH}/recipientUsers`, operationId: "NotificationRecipientUser_ListByNotification" },
  { method: "HEAD", path: RECIPIENT_USER_PATH, operationId: "NotificationRecipientUser_CheckEntityExists" },
  { method: "PUT", path: RECIPIENT_USER_PATH, operationId: "NotificationRecipientUser_CreateOrUpdate" },
  { method: "DELETE", path: RECIPIENT_USER_PATH, operationId: "NotificationRecipientUser_Delete" },
  { method: "GET", path: `${NOTIFICATION_PATH}/recipientEmails`, operationId: "NotificationRecipientEmail_ListByNotification" },
  { method: "HEAD", path: RECIPIENT_EMAIL_PATH, operationId: "NotificationRecipientEmail_CheckEntityExists" },
  { method: "PUT", path: RECIPIENT_EMAIL_PATH, operationId: "NotificationRecipientEmail_CreateOrUpdate" },
  { method: "DELETE", path: RECIPIENT_EMAIL_PATH, operationId: "NotificationRecipientEmail_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, PathValue>>;

/** Notification contract returned by the notification operations. */
export interface NotificationContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: {
    readonly title?: string;
    readonly description?: string;
  };
}

/** Recipient user contract returned by the recipient user operations. */
export interface RecipientUserContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly userId?: string;
}

/** Recipient email contract returned by the recipient email operations. */
export interface RecipientEmailContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly email?: string;
}

/** Paged collection envelope shared by the list operations. */
export interface PagedCollection<T> {
  readonly value?: readonly T[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription identifier used by every path. */
  subscriptionId?: string;
  /** Azure resource group name used by every path. */
  resourceGroupName?: string;
  /** API Management service name used by every path. */
  serviceName?: string;
  /** `api-version` query value (default `2020-06-01-preview`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as the `Authorization` header. */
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

/** Parameters accepted by the notification list operation. */
export interface ListOptions extends RequestOptions {
  top?: number;
  skip?: number;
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Azure API Management notification/recipient API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, resourceGroupName, serviceName, accessToken });
 * const recipients = await client.listNotificationRecipientUsers("RequestPublisherNotificationMessage");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly serviceName: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(template: string, pathParams: PathParams = {}, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const resolved = fillPath(template, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
      serviceName: this.serviceName,
      ...pathParams,
    });
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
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

  /** `GET /notifications` — list notification definitions of the service. */
  async listNotifications(options: ListOptions = {}): Promise<PagedCollection<NotificationContract>> {
    return this.request<PagedCollection<NotificationContract>>("GET", `${SERVICE_PATH}/notifications`, {
      query: { $top: options.top, $skip: options.skip },
      signal: options.signal,
    });
  }

  /** `GET /notifications/{notificationName}` — read one notification definition. */
  async getNotification(notificationName: string, options: RequestOptions = {}): Promise<NotificationContract> {
    return this.request<NotificationContract>("GET", NOTIFICATION_PATH, {
      pathParams: { notificationName },
      signal: options.signal,
    });
  }

  /** `PUT /notifications/{notificationName}` — create or update a notification. */
  async createOrUpdateNotification(
    notificationName: string,
    body: NotificationContract = {},
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>("PUT", NOTIFICATION_PATH, {
      pathParams: { notificationName },
      body,
      headers: options.ifMatch === undefined ? {} : { "If-Match": options.ifMatch },
      signal: options.signal,
    });
  }

  /** `GET /notifications/{notificationName}/recipientUsers` — list subscribed users. */
  async listNotificationRecipientUsers(
    notificationName: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<RecipientUserContract>> {
    return this.request<PagedCollection<RecipientUserContract>>("GET", `${NOTIFICATION_PATH}/recipientUsers`, {
      pathParams: { notificationName },
      signal: options.signal,
    });
  }

  /** `HEAD /notifications/{notificationName}/recipientUsers/{userId}` — existence check. */
  async checkNotificationRecipientUserExists(
    notificationName: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.exists(RECIPIENT_USER_PATH, { notificationName, userId }, options);
  }

  /** `PUT /notifications/{notificationName}/recipientUsers/{userId}` — subscribe a user. */
  async addNotificationRecipientUser(
    notificationName: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<RecipientUserContract> {
    return this.request<RecipientUserContract>("PUT", RECIPIENT_USER_PATH, {
      pathParams: { notificationName, userId },
      signal: options.signal,
    });
  }

  /** `DELETE /notifications/{notificationName}/recipientUsers/{userId}` — unsubscribe a user. */
  async deleteNotificationRecipientUser(
    notificationName: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", RECIPIENT_USER_PATH, {
      pathParams: { notificationName, userId },
      signal: options.signal,
    });
  }

  /** `GET /notifications/{notificationName}/recipientEmails` — list subscribed emails. */
  async listNotificationRecipientEmails(
    notificationName: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<RecipientEmailContract>> {
    return this.request<PagedCollection<RecipientEmailContract>>("GET", `${NOTIFICATION_PATH}/recipientEmails`, {
      pathParams: { notificationName },
      signal: options.signal,
    });
  }

  /** `HEAD /notifications/{notificationName}/recipientEmails/{email}` — existence check. */
  async checkNotificationRecipientEmailExists(
    notificationName: string,
    email: string,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.exists(RECIPIENT_EMAIL_PATH, { notificationName, email }, options);
  }

  /** `PUT /notifications/{notificationName}/recipientEmails/{email}` — subscribe an email. */
  async addNotificationRecipientEmail(
    notificationName: string,
    email: string,
    options: RequestOptions = {}
  ): Promise<RecipientEmailContract> {
    return this.request<RecipientEmailContract>("PUT", RECIPIENT_EMAIL_PATH, {
      pathParams: { notificationName, email },
      signal: options.signal,
    });
  }

  /** `DELETE /notifications/{notificationName}/recipientEmails/{email}` — unsubscribe an email. */
  async deleteNotificationRecipientEmail(
    notificationName: string,
    email: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", RECIPIENT_EMAIL_PATH, {
      pathParams: { notificationName, email },
      signal: options.signal,
    });
  }

  private async exists(template: string, pathParams: PathParams, options: RequestOptions): Promise<boolean> {
    try {
      await this.request<unknown>("HEAD", template, { pathParams, signal: options.signal });
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  private buildHeaders(hasBody: boolean, extra: Readonly<Record<string, string>>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(extra)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.accessToken !== undefined && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async request<T>(
    method: string,
    template: string,
    options: {
      pathParams?: PathParams;
      query?: Readonly<Record<string, QueryValue>>;
      body?: unknown;
      headers?: Readonly<Record<string, string>>;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const url = this.buildUrl(template, options.pathParams ?? {}, options.query ?? {});
    const hasBody = options.body !== undefined;
    const payload = hasBody ? JSON.stringify(options.body) : undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      const callerSignal = options.signal;
      if (callerSignal) {
        if (callerSignal.aborted) {
          controller.abort();
        } else {
          callerSignal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = this.buildHeaders(hasBody, options.headers ?? {});
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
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
