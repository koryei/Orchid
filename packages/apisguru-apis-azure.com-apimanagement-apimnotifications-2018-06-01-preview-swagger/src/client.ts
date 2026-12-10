/**
 * Zero-dependency TypeScript SDK for the Azure API Management Notifications API
 * (`apisguru-apis-azure.com-apimanagement-apimnotifications-2018-06-01-preview-swagger`).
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

/** Notification identifier, e.g. `RequestPublisherNotificationMessage`. */
export type NotificationName = string;

/** Subscription, resource group and API Management service identifying the resource. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Recipients subscribed to a notification. */
export interface NotificationRecipients {
  readonly emails?: readonly string[];
  readonly users?: readonly string[];
}

/** Writable notification properties. */
export interface NotificationProperties {
  readonly title: string;
  readonly description?: string;
  readonly recipients?: NotificationRecipients;
}

/** Notification resource returned by the service. */
export interface NotificationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: NotificationProperties;
}

/** Paged notification collection. */
export interface PagedNotificationList {
  readonly value?: readonly NotificationContract[];
  readonly nextLink?: string;
}

/** Recipient email resource. */
export interface RecipientEmailContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: { readonly email?: string };
}

/** Paged recipient email collection. */
export interface PagedRecipientEmailList {
  readonly value?: readonly RecipientEmailContract[];
  readonly nextLink?: string;
}

/** Recipient user resource. */
export interface RecipientUserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: { readonly userId?: string };
}

/** Paged recipient user collection. */
export interface PagedRecipientUserList {
  readonly value?: readonly RecipientUserContract[];
  readonly nextLink?: string;
}

/** Paging parameters accepted by list operations. */
export interface ListOptions {
  readonly top?: number;
  readonly skip?: number;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01-preview`. */
  apiVersion?: string;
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

/** Error thrown for non-2xx responses. */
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function pagingQuery(list: ListOptions): Record<string, QueryValue> {
  return { $top: list.top, $skip: list.skip };
}

/**
 * Typed client for the Azure API Management Notifications API.
 *
 * @example
 * const client = new OrchidClient();
 * const notifications = await client.notificationListByService({
 *   subscriptionId: "subid",
 *   resourceGroupName: "rg1",
 *   serviceName: "apimService1",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private notificationsPath(scope: ServiceScope): string {
    const subscriptionId = encodeURIComponent(scope.subscriptionId);
    const resourceGroupName = encodeURIComponent(scope.resourceGroupName);
    const serviceName = encodeURIComponent(scope.serviceName);
    return `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.ApiManagement/service/${serviceName}/notifications`;
  }

  private notificationPath(scope: ServiceScope, notificationName: NotificationName): string {
    return `${this.notificationsPath(scope)}/${encodeURIComponent(notificationName)}`;
  }

  /** `GET .../notifications` — lists a collection of properties defined within a service instance. */
  async notificationListByService(
    scope: ServiceScope,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<PagedNotificationList> {
    return this.request("GET", this.notificationsPath(scope), pagingQuery(list), options);
  }

  /** `GET .../notifications/{notificationName}` — gets the details of a notification. */
  async notificationGet(
    scope: ServiceScope,
    notificationName: NotificationName,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.request("GET", this.notificationPath(scope, notificationName), {}, options);
  }

  /** `PUT .../notifications/{notificationName}` — creates or updates a publisher notification. */
  async notificationCreateOrUpdate(
    scope: ServiceScope,
    notificationName: NotificationName,
    body: NotificationProperties,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.request("PUT", this.notificationPath(scope, notificationName), {}, options, body);
  }

  /** `GET .../notifications/{notificationName}/recipientEmails` — lists subscribed emails. */
  async notificationRecipientEmailListByNotification(
    scope: ServiceScope,
    notificationName: NotificationName,
    options: RequestOptions = {}
  ): Promise<PagedRecipientEmailList> {
    return this.request(
      "GET",
      `${this.notificationPath(scope, notificationName)}/recipientEmails`,
      {},
      options
    );
  }

  /** `DELETE .../recipientEmails/{email}` — removes an email from the notification. */
  async notificationRecipientEmailDelete(
    scope: ServiceScope,
    notificationName: NotificationName,
    email: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${this.notificationPath(scope, notificationName)}/recipientEmails/${encodeURIComponent(email)}`;
    await this.request<undefined>("DELETE", path, {}, options);
  }

  /** `HEAD .../recipientEmails/{email}` — checks whether the email is subscribed. */
  async notificationRecipientEmailCheckEntityExists(
    scope: ServiceScope,
    notificationName: NotificationName,
    email: string,
    options: RequestOptions = {}
  ): Promise<boolean> {
    const path = `${this.notificationPath(scope, notificationName)}/recipientEmails/${encodeURIComponent(email)}`;
    await this.request<undefined>("HEAD", path, {}, options);
    return true;
  }

  /** `PUT .../recipientEmails/{email}` — adds the email to the notification recipients. */
  async notificationRecipientEmailCreateOrUpdate(
    scope: ServiceScope,
    notificationName: NotificationName,
    email: string,
    options: RequestOptions = {}
  ): Promise<RecipientEmailContract> {
    const path = `${this.notificationPath(scope, notificationName)}/recipientEmails/${encodeURIComponent(email)}`;
    return this.request("PUT", path, {}, options);
  }

  /** `GET .../notifications/{notificationName}/recipientUsers` — lists subscribed users. */
  async notificationRecipientUserListByNotification(
    scope: ServiceScope,
    notificationName: NotificationName,
    options: RequestOptions = {}
  ): Promise<PagedRecipientUserList> {
    return this.request(
      "GET",
      `${this.notificationPath(scope, notificationName)}/recipientUsers`,
      {},
      options
    );
  }

  /** `DELETE .../recipientUsers/{userId}` — removes a user from the notification. */
  async notificationRecipientUserDelete(
    scope: ServiceScope,
    notificationName: NotificationName,
    userId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${this.notificationPath(scope, notificationName)}/recipientUsers/${encodeURIComponent(userId)}`;
    await this.request<undefined>("DELETE", path, {}, options);
  }

  /** `HEAD .../recipientUsers/{userId}` — checks whether the user is subscribed. */
  async notificationRecipientUserCheckEntityExists(
    scope: ServiceScope,
    notificationName: NotificationName,
    userId: string,
    options: RequestOptions = {}
  ): Promise<boolean> {
    const path = `${this.notificationPath(scope, notificationName)}/recipientUsers/${encodeURIComponent(userId)}`;
    await this.request<undefined>("HEAD", path, {}, options);
    return true;
  }

  /** `PUT .../recipientUsers/{userId}` — adds the user to the notification recipients. */
  async notificationRecipientUserCreateOrUpdate(
    scope: ServiceScope,
    notificationName: NotificationName,
    userId: string,
    options: RequestOptions = {}
  ): Promise<RecipientUserContract> {
    const path = `${this.notificationPath(scope, notificationName)}/recipientUsers/${encodeURIComponent(userId)}`;
    return this.request("PUT", path, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
    let attempt = 0;

    for (;;) {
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
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
