/**
 * Zero-dependency TypeScript SDK for the Azure API Management Notification REST API
 * (`apisguru-apis-azure.com-apimanagement-apimnotifications-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const NOTIFICATIONS_PATH = `${SERVICE_PREFIX}/notifications`;

const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/{notificationName}`;

const RECIPIENT_EMAILS_PATH = `${NOTIFICATION_PATH}/recipientEmails`;

const RECIPIENT_EMAIL_PATH = `${RECIPIENT_EMAILS_PATH}/{email}`;

const RECIPIENT_USERS_PATH = `${NOTIFICATION_PATH}/recipientUsers`;

const RECIPIENT_USER_PATH = `${RECIPIENT_USERS_PATH}/{uid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: NOTIFICATIONS_PATH, operationId: "Notification_ListByService" },
  { method: "GET", path: NOTIFICATION_PATH, operationId: "Notification_Get" },
  { method: "PUT", path: NOTIFICATION_PATH, operationId: "Notification_CreateOrUpdate" },
  {
    method: "GET",
    path: RECIPIENT_EMAILS_PATH,
    operationId: "NotificationRecipientEmail_ListByNotification",
  },
  {
    method: "DELETE",
    path: RECIPIENT_EMAIL_PATH,
    operationId: "NotificationRecipientEmail_Delete",
  },
  {
    method: "HEAD",
    path: RECIPIENT_EMAIL_PATH,
    operationId: "NotificationRecipientEmail_CheckEntityExists",
  },
  {
    method: "PUT",
    path: RECIPIENT_EMAIL_PATH,
    operationId: "NotificationRecipientEmail_CreateOrUpdate",
  },
  {
    method: "GET",
    path: RECIPIENT_USERS_PATH,
    operationId: "NotificationRecipientUser_ListByNotification",
  },
  {
    method: "DELETE",
    path: RECIPIENT_USER_PATH,
    operationId: "NotificationRecipientUser_Delete",
  },
  {
    method: "HEAD",
    path: RECIPIENT_USER_PATH,
    operationId: "NotificationRecipientUser_CheckEntityExists",
  },
  {
    method: "PUT",
    path: RECIPIENT_USER_PATH,
    operationId: "NotificationRecipientUser_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Notification names supported by the API Management service. */
export type NotificationName =
  | "RequestPublisherNotificationMessage"
  | "PurchasePublisherNotificationMessage"
  | "NewApplicationNotificationMessage"
  | "BCC"
  | "NewIssuePublisherNotificationMessage"
  | "AccountClosedPublisher"
  | "QuotaLimitApproachingPublisherNotificationMessage";

/** Resource envelope of an Api Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Emails and users subscribed to a notification. */
export interface RecipientsContractProperties {
  readonly emails?: readonly string[];
  readonly users?: readonly string[];
}

/** Notification contract properties. */
export interface NotificationContractProperties {
  readonly description?: string;
  readonly recipients?: RecipientsContractProperties;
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
export interface RecipientUsersContractProperties {
  readonly userId?: string;
}

/** Recipient User details. */
export interface RecipientUserContract extends Resource {
  readonly properties?: RecipientUsersContractProperties;
}

/** Paged Recipient User list representation. */
export interface RecipientUserCollection {
  readonly nextLink?: string;
  readonly value?: readonly RecipientUserContract[];
}

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response contract. */
export interface ErrorResponse {
  readonly error?: ErrorBody;
}

/** Api Management service coordinates shared by every operation. */
export interface ServicePathParams {
  /** Subscription id; falls back to the client-level `subscriptionId` when omitted. */
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters of the operations bound to a single notification. */
export interface NotificationPathParams extends ServicePathParams {
  notificationName: NotificationName | string;
}

/** Parameters of the notification list operation. */
export interface NotificationListParams extends ServicePathParams {
  top?: number;
  skip?: number;
}

/** Parameters of the notification create-or-update operation. */
export interface NotificationCreateParams extends NotificationPathParams {
  body?: NotificationContract;
  ifMatch?: string;
}

/** Path parameters of the operations bound to a notification recipient email. */
export interface RecipientEmailPathParams extends NotificationPathParams {
  email: string;
}

/** Path parameters of the operations bound to a notification recipient user. */
export interface RecipientUserPathParams extends NotificationPathParams {
  uid: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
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
  signal?: AbortSignal;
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

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly etag: string | null;
  readonly text: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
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

/**
 * Typed client for the Azure API Management Notification REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const notifications = await client.notificationsList({ resourceGroupName: "rg1", serviceName: "apim1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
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

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET .../notifications` — lists a collection of notifications defined within a service instance. */
  async notificationsList(
    params: NotificationListParams,
    options: RequestOptions = {}
  ): Promise<NotificationCollection> {
    return this.requestJson<NotificationCollection>(
      "GET",
      NOTIFICATIONS_PATH,
      this.servicePath(params),
      { $top: params.top, $skip: params.skip },
      undefined,
      options
    );
  }

  /** `GET .../notifications/{notificationName}` — gets the details of one notification. */
  async notificationGet(
    params: NotificationPathParams,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.requestJson<NotificationContract>(
      "GET",
      NOTIFICATION_PATH,
      this.notificationPath(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../notifications/{notificationName}` — updates a notification. */
  async notificationCreateOrUpdate(
    params: NotificationCreateParams,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    return this.requestJson<NotificationContract>(
      "PUT",
      NOTIFICATION_PATH,
      this.notificationPath(params),
      {},
      params.body,
      options,
      headers
    );
  }

  /** `GET .../notifications/{notificationName}/recipientEmails` — lists the subscribed recipient emails. */
  async recipientEmailList(
    params: NotificationPathParams,
    options: RequestOptions = {}
  ): Promise<RecipientEmailCollection> {
    return this.requestJson<RecipientEmailCollection>(
      "GET",
      RECIPIENT_EMAILS_PATH,
      this.notificationPath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../notifications/{notificationName}/recipientEmails/{email}` — removes an email recipient. */
  async recipientEmailDelete(
    params: RecipientEmailPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      RECIPIENT_EMAIL_PATH,
      this.recipientEmailPath(params),
      {},
      undefined,
      options
    );
  }

  /** `HEAD .../notifications/{notificationName}/recipientEmails/{email}` — is the email subscribed? */
  async recipientEmailCheck(
    params: RecipientEmailPathParams,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.checkExists(RECIPIENT_EMAIL_PATH, this.recipientEmailPath(params), options);
  }

  /** `PUT .../notifications/{notificationName}/recipientEmails/{email}` — adds an email recipient. */
  async recipientEmailCreateOrUpdate(
    params: RecipientEmailPathParams,
    options: RequestOptions = {}
  ): Promise<RecipientEmailContract> {
    return this.requestJson<RecipientEmailContract>(
      "PUT",
      RECIPIENT_EMAIL_PATH,
      this.recipientEmailPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../notifications/{notificationName}/recipientUsers` — lists the subscribed recipient users. */
  async recipientUserList(
    params: NotificationPathParams,
    options: RequestOptions = {}
  ): Promise<RecipientUserCollection> {
    return this.requestJson<RecipientUserCollection>(
      "GET",
      RECIPIENT_USERS_PATH,
      this.notificationPath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../notifications/{notificationName}/recipientUsers/{uid}` — removes a user recipient. */
  async recipientUserDelete(
    params: RecipientUserPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      RECIPIENT_USER_PATH,
      this.recipientUserPath(params),
      {},
      undefined,
      options
    );
  }

  /** `HEAD .../notifications/{notificationName}/recipientUsers/{uid}` — is the user subscribed? */
  async recipientUserCheck(
    params: RecipientUserPathParams,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.checkExists(RECIPIENT_USER_PATH, this.recipientUserPath(params), options);
  }

  /** `PUT .../notifications/{notificationName}/recipientUsers/{uid}` — adds a user recipient. */
  async recipientUserCreateOrUpdate(
    params: RecipientUserPathParams,
    options: RequestOptions = {}
  ): Promise<RecipientUserContract> {
    return this.requestJson<RecipientUserContract>(
      "PUT",
      RECIPIENT_USER_PATH,
      this.recipientUserPath(params),
      {},
      undefined,
      options
    );
  }

  private servicePath(params: ServicePathParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private notificationPath(params: NotificationPathParams): Record<string, string> {
    return { ...this.servicePath(params), notificationName: params.notificationName };
  }

  private recipientEmailPath(params: RecipientEmailPathParams): Record<string, string> {
    return { ...this.notificationPath(params), email: params.email };
  }

  private recipientUserPath(params: RecipientUserPathParams): Record<string, string> {
    return { ...this.notificationPath(params), uid: params.uid };
  }

  private async checkExists(
    template: string,
    pathParams: Record<string, string>,
    options: RequestOptions
  ): Promise<boolean> {
    try {
      await this.send("HEAD", template, pathParams, {}, undefined, options);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  private async requestJson<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.send(
      method,
      template,
      pathParams,
      query,
      body,
      options,
      extraHeaders
    );
    return parseBody(response.text, true) as T;
  }

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<RawResponse> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const snapshot: RawResponse = {
          status: response.status,
          ok: response.ok,
          etag: response.headers.get("ETag"),
          text,
        };
        if (snapshot.ok) {
          return snapshot;
        }
        if (RETRYABLE_STATUS.has(snapshot.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response.headers.get("Retry-After"), attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${snapshot.status} for ${method} ${path}`,
          snapshot.status,
          parseBody(text, false)
        );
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

  private retryDelay(retryAfter: string | null, attempt: number): number {
    const seconds = Number(retryAfter ?? "0");
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
