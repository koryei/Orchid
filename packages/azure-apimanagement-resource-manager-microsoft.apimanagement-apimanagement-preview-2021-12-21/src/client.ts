/**
 * Zero-dependency TypeScript SDK for the Azure API Management Notification
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-21`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath, sanitizeHeaderValue } from "./patch.tmp";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const NOTIFICATION_SCOPE = `${SERVICE_SCOPE}/notifications/{notificationName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_SCOPE}/notifications`, operationId: "Notification_ListByService" },
  { method: "GET", path: NOTIFICATION_SCOPE, operationId: "Notification_Get" },
  { method: "PUT", path: NOTIFICATION_SCOPE, operationId: "Notification_CreateOrUpdate" },
  {
    method: "GET",
    path: `${NOTIFICATION_SCOPE}/recipientUsers`,
    operationId: "NotificationRecipientUser_ListByNotification",
  },
  {
    method: "HEAD",
    path: `${NOTIFICATION_SCOPE}/recipientUsers/{userId}`,
    operationId: "NotificationRecipientUser_CheckEntityExists",
  },
  {
    method: "PUT",
    path: `${NOTIFICATION_SCOPE}/recipientUsers/{userId}`,
    operationId: "NotificationRecipientUser_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${NOTIFICATION_SCOPE}/recipientUsers/{userId}`,
    operationId: "NotificationRecipientUser_Delete",
  },
  {
    method: "GET",
    path: `${NOTIFICATION_SCOPE}/recipientEmails`,
    operationId: "NotificationRecipientEmail_ListByNotification",
  },
  {
    method: "HEAD",
    path: `${NOTIFICATION_SCOPE}/recipientEmails/{email}`,
    operationId: "NotificationRecipientEmail_CheckEntityExists",
  },
  {
    method: "PUT",
    path: `${NOTIFICATION_SCOPE}/recipientEmails/{email}`,
    operationId: "NotificationRecipientEmail_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${NOTIFICATION_SCOPE}/recipientEmails/{email}`,
    operationId: "NotificationRecipientEmail_Delete",
  },
];

/** Default ARM endpoint from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version this SDK was generated from. */
export const DEFAULT_API_VERSION = "2021-12-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Publisher notification contract returned by the Notification endpoints. */
export interface NotificationContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: {
    readonly title?: string;
    readonly description?: string;
  };
}

/** Recipient user contract returned by the RecipientUser endpoints. */
export interface RecipientUserContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: {
    readonly userId?: string;
  };
}

/** Recipient email contract returned by the RecipientEmail endpoints. */
export interface RecipientEmailContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: {
    readonly email?: string;
  };
}

/** Paged ARM collection envelope. */
export interface ArmCollection<T> {
  readonly value?: readonly T[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Collection of publisher notifications. */
export type NotificationCollection = ArmCollection<NotificationContract>;

/** Collection of notification recipient users. */
export type RecipientUserCollection = ArmCollection<RecipientUserContract>;

/** Collection of notification recipient emails. */
export type RecipientEmailCollection = ArmCollection<RecipientEmailContract>;

/** Error payload emitted by ARM. */
export interface ArmErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Service-scoped path parameters shared by every operation. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Notification-scoped path parameters. */
export interface NotificationScope extends ServiceScope {
  readonly notificationName: string;
}

/** Recipient-user scoped path parameters. */
export interface RecipientUserScope extends NotificationScope {
  readonly userId: string;
}

/** Recipient-email scoped path parameters. */
export interface RecipientEmailScope extends NotificationScope {
  readonly email: string;
}

/** Parameters for `GET .../notifications`. */
export interface ListNotificationsParams extends ServiceScope {
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters for `GET .../notifications/{notificationName}`. */
export type GetNotificationParams = NotificationScope;

/** Parameters for `PUT .../notifications/{notificationName}`. */
export interface CreateOrUpdateNotificationParams extends NotificationScope {
  readonly ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2021-12-01-preview`). */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string>;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure API Management Notification API.
 *
 * @example
 * const client = new OrchidClient({ headers: { authorization: `Bearer ${token}` } });
 * const notifications = await client.listNotifications({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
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

  /** `GET .../notifications` — list publisher notifications of a service. */
  async listNotifications(
    params: ListNotificationsParams,
    options: RequestOptions = {}
  ): Promise<NotificationCollection> {
    return this.request<NotificationCollection>(
      "GET",
      SDK_ENDPOINTS[0]?.path ?? "",
      params,
      { $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `GET .../notifications/{notificationName}` — read one notification. */
  async getNotification(
    params: GetNotificationParams,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>("GET", SDK_ENDPOINTS[1]?.path ?? "", params, {}, options);
  }

  /** `PUT .../notifications/{notificationName}` — create or update a notification. */
  async createOrUpdateNotification(
    params: CreateOrUpdateNotificationParams,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    const ifMatch: Record<string, string> = params.ifMatch ? { "If-Match": params.ifMatch } : {};
    return this.request<NotificationContract>("PUT", SDK_ENDPOINTS[2]?.path ?? "", params, {}, {
      ...options,
      headers: { ...options.headers, ...ifMatch },
    });
  }

  /** `GET .../notifications/{notificationName}/recipientUsers` — list recipient users. */
  async listNotificationRecipientUsers(
    params: NotificationScope,
    options: RequestOptions = {}
  ): Promise<RecipientUserCollection> {
    return this.request<RecipientUserCollection>("GET", SDK_ENDPOINTS[3]?.path ?? "", params, {}, options);
  }

  /** `HEAD .../recipientUsers/{userId}` — is the user subscribed to the notification. */
  async checkNotificationRecipientUserExists(
    params: RecipientUserScope,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.requestHead(SDK_ENDPOINTS[4]?.path ?? "", params, options);
  }

  /** `PUT .../recipientUsers/{userId}` — subscribe a user to the notification. */
  async createOrUpdateNotificationRecipientUser(
    params: RecipientUserScope,
    options: RequestOptions = {}
  ): Promise<RecipientUserContract> {
    return this.request<RecipientUserContract>("PUT", SDK_ENDPOINTS[5]?.path ?? "", params, {}, options);
  }

  /** `DELETE .../recipientUsers/{userId}` — unsubscribe a user from the notification. */
  async deleteNotificationRecipientUser(
    params: RecipientUserScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", SDK_ENDPOINTS[6]?.path ?? "", params, {}, options);
  }

  /** `GET .../notifications/{notificationName}/recipientEmails` — list recipient emails. */
  async listNotificationRecipientEmails(
    params: NotificationScope,
    options: RequestOptions = {}
  ): Promise<RecipientEmailCollection> {
    return this.request<RecipientEmailCollection>("GET", SDK_ENDPOINTS[7]?.path ?? "", params, {}, options);
  }

  /** `HEAD .../recipientEmails/{email}` — is the email subscribed to the notification. */
  async checkNotificationRecipientEmailExists(
    params: RecipientEmailScope,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.requestHead(SDK_ENDPOINTS[8]?.path ?? "", params, options);
  }

  /** `PUT .../recipientEmails/{email}` — subscribe an email to the notification. */
  async createOrUpdateNotificationRecipientEmail(
    params: RecipientEmailScope,
    options: RequestOptions = {}
  ): Promise<RecipientEmailContract> {
    return this.request<RecipientEmailContract>("PUT", SDK_ENDPOINTS[9]?.path ?? "", params, {}, options);
  }

  /** `DELETE .../recipientEmails/{email}` — unsubscribe an email from the notification. */
  async deleteNotificationRecipientEmail(
    params: RecipientEmailScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", SDK_ENDPOINTS[10]?.path ?? "", params, {}, options);
  }

  private async requestHead(
    template: string,
    params: object,
    options: RequestOptions
  ): Promise<boolean> {
    try {
      await this.send("HEAD", template, params, {}, options);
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
    template: string,
    params: object,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, template, params, query, options);
    return parseBody(await response.text(), true) as T;
  }

  private async send(
    method: string,
    template: string,
    params: object,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<Response> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });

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

export { fillPath, sanitizeHeaderValue, type PathValue } from "./patch.tmp";
