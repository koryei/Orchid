/**
 * Zero-dependency TypeScript SDK for the Azure API Management Resource Manager
 * Notification API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-25`,
 * API version `2021-04-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATION = `${SERVICE}/notifications/{notificationName}`;
const RECIPIENT_USER = `${NOTIFICATION}/recipientUsers/{userId}`;
const RECIPIENT_EMAIL = `${NOTIFICATION}/recipientEmails/{email}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE}/notifications`, operationId: "Notification_ListByService" },
  { method: "GET", path: NOTIFICATION, operationId: "Notification_Get" },
  { method: "PUT", path: NOTIFICATION, operationId: "Notification_CreateOrUpdate" },
  { method: "GET", path: `${NOTIFICATION}/recipientUsers`, operationId: "NotificationRecipientUser_ListByNotification" },
  { method: "HEAD", path: RECIPIENT_USER, operationId: "NotificationRecipientUser_CheckEntityExists" },
  { method: "PUT", path: RECIPIENT_USER, operationId: "NotificationRecipientUser_CreateOrUpdate" },
  { method: "DELETE", path: RECIPIENT_USER, operationId: "NotificationRecipientUser_Delete" },
  { method: "GET", path: `${NOTIFICATION}/recipientEmails`, operationId: "NotificationRecipientEmail_ListByNotification" },
  { method: "HEAD", path: RECIPIENT_EMAIL, operationId: "NotificationRecipientEmail_CheckEntityExists" },
  { method: "PUT", path: RECIPIENT_EMAIL, operationId: "NotificationRecipientEmail_CreateOrUpdate" },
  { method: "DELETE", path: RECIPIENT_EMAIL, operationId: "NotificationRecipientEmail_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource identity used to address one API Management service instance. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** OData list parameters accepted by the paged collection operations. */
export interface ListOptions {
  /** Number of records to return (`$top`). */
  top?: number;
  /** Number of records to skip (`$skip`). */
  skip?: number;
}

/** A notification contract returned by the Notification operations. */
export interface NotificationContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: {
    readonly title?: string;
    readonly description?: string;
  };
}

/** A paged collection of notification contracts. */
export interface NotificationCollection {
  readonly value?: readonly NotificationContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** A recipient user contract. */
export interface RecipientUserContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: { readonly userId?: string };
}

/** A paged collection of recipient user contracts. */
export interface RecipientUserCollection {
  readonly value?: readonly RecipientUserContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** A recipient email contract. */
export interface RecipientEmailContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: { readonly email?: string };
}

/** A paged collection of recipient email contracts. */
export interface RecipientEmailCollection {
  readonly value?: readonly RecipientEmailContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value, defaults to `2021-04-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Parameters shared by every notification operation. */
export interface NotificationParams extends ServiceScope, RequestOptions {
  notificationName: string;
}

/** Parameters of the recipient user operations. */
export interface RecipientUserParams extends NotificationParams {
  userId: string;
}

/** Parameters of the recipient email operations. */
export interface RecipientEmailParams extends NotificationParams {
  email: string;
}

/** Parameters of {@link OrchidClient.notificationListByService}. */
export interface ListNotificationsParams extends ServiceScope, ListOptions, RequestOptions {}

/** Parameters of {@link OrchidClient.notificationGet}. */
export type GetNotificationParams = NotificationParams;

/** Parameters of {@link OrchidClient.notificationCreateOrUpdate}. */
export interface CreateOrUpdateNotificationParams extends NotificationParams {
  properties?: NotificationContract["properties"];
  ifMatch?: string;
}

/** Parameters of {@link OrchidClient.notificationRecipientUserList}. */
export type ListRecipientUsersParams = NotificationParams;

/** Parameters of {@link OrchidClient.notificationRecipientEmailList}. */
export type ListRecipientEmailsParams = NotificationParams;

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
const DEFAULT_API_VERSION = "2021-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NO_STATUS: ReadonlySet<number> = new Set<number>();

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (trimmed.includes("..")) {
    throw new Error("Path traversal is not allowed in path parameters");
  }
  return encodeURIComponent(trimmed);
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

function mergeSignal(params: RequestOptions, options: RequestOptions): RequestOptions {
  const signal = options.signal ?? params.signal;
  return signal === undefined ? {} : { signal };
}

/**
 * Typed client for the Azure API Management Notification API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const notifications = await client.notificationListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET .../notifications` — list notification properties of a service instance. */
  async notificationListByService(
    params: ListNotificationsParams,
    options: RequestOptions = {}
  ): Promise<NotificationCollection> {
    return this.request<NotificationCollection>(
      "GET",
      `${this.servicePath(params)}/notifications`,
      { $top: params.top, $skip: params.skip },
      mergeSignal(params, options)
    );
  }

  /** `GET .../notifications/{notificationName}` — get one notification. */
  async notificationGet(
    params: GetNotificationParams,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>(
      "GET",
      this.notificationPath(params),
      {},
      mergeSignal(params, options)
    );
  }

  /** `PUT .../notifications/{notificationName}` — create or update a notification. */
  async notificationCreateOrUpdate(
    params: CreateOrUpdateNotificationParams,
    options: RequestOptions = {}
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>(
      "PUT",
      this.notificationPath(params),
      {},
      mergeSignal(params, options),
      params.properties === undefined ? undefined : { properties: params.properties },
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../notifications/{notificationName}/recipientUsers` — list subscribed users. */
  async notificationRecipientUserList(
    params: ListRecipientUsersParams,
    options: RequestOptions = {}
  ): Promise<RecipientUserCollection> {
    return this.request<RecipientUserCollection>(
      "GET",
      `${this.notificationPath(params)}/recipientUsers`,
      {},
      mergeSignal(params, options)
    );
  }

  /** `HEAD .../recipientUsers/{userId}` — check whether a user is subscribed. */
  async notificationRecipientUserCheck(
    params: RecipientUserParams,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.requestExists(
      `${this.notificationPath(params)}/recipientUsers/${encodeSegment(params.userId)}`,
      mergeSignal(params, options)
    );
  }

  /** `PUT .../recipientUsers/{userId}` — subscribe a user to the notification. */
  async notificationRecipientUserCreateOrUpdate(
    params: RecipientUserParams,
    options: RequestOptions = {}
  ): Promise<RecipientUserContract> {
    return this.request<RecipientUserContract>(
      "PUT",
      `${this.notificationPath(params)}/recipientUsers/${encodeSegment(params.userId)}`,
      {},
      mergeSignal(params, options)
    );
  }

  /** `DELETE .../recipientUsers/{userId}` — unsubscribe a user from the notification. */
  async notificationRecipientUserDelete(
    params: RecipientUserParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestVoid(
      "DELETE",
      `${this.notificationPath(params)}/recipientUsers/${encodeSegment(params.userId)}`,
      mergeSignal(params, options)
    );
  }

  /** `GET .../notifications/{notificationName}/recipientEmails` — list subscribed emails. */
  async notificationRecipientEmailList(
    params: ListRecipientEmailsParams,
    options: RequestOptions = {}
  ): Promise<RecipientEmailCollection> {
    return this.request<RecipientEmailCollection>(
      "GET",
      `${this.notificationPath(params)}/recipientEmails`,
      {},
      mergeSignal(params, options)
    );
  }

  /** `HEAD .../recipientEmails/{email}` — check whether an email is subscribed. */
  async notificationRecipientEmailCheck(
    params: RecipientEmailParams,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.requestExists(
      `${this.notificationPath(params)}/recipientEmails/${encodeSegment(params.email)}`,
      mergeSignal(params, options)
    );
  }

  /** `PUT .../recipientEmails/{email}` — subscribe an email to the notification. */
  async notificationRecipientEmailCreateOrUpdate(
    params: RecipientEmailParams,
    options: RequestOptions = {}
  ): Promise<RecipientEmailContract> {
    return this.request<RecipientEmailContract>(
      "PUT",
      `${this.notificationPath(params)}/recipientEmails/${encodeSegment(params.email)}`,
      {},
      mergeSignal(params, options)
    );
  }

  /** `DELETE .../recipientEmails/{email}` — unsubscribe an email from the notification. */
  async notificationRecipientEmailDelete(
    params: RecipientEmailParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestVoid(
      "DELETE",
      `${this.notificationPath(params)}/recipientEmails/${encodeSegment(params.email)}`,
      mergeSignal(params, options)
    );
  }

  private servicePath(scope: ServiceScope): string {
    return `/subscriptions/${encodeSegment(scope.subscriptionId)}/resourceGroups/${encodeSegment(
      scope.resourceGroupName
    )}/providers/Microsoft.ApiManagement/service/${encodeSegment(scope.serviceName)}`;
  }

  private notificationPath(params: NotificationParams): string {
    return `${this.servicePath(params)}/notifications/${encodeSegment(params.notificationName)}`;
  }

  private async requestExists(path: string, options: RequestOptions): Promise<boolean> {
    const response = await this.send(
      "HEAD",
      path,
      {},
      options,
      undefined,
      {},
      new Set<number>([404])
    );
    return response.status >= 200 && response.status < 300;
  }

  private async requestVoid(method: string, path: string, options: RequestOptions): Promise<void> {
    await this.send(method, path, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.send(method, path, query, options, body, extraHeaders);
    const text = method === "HEAD" ? "" : await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {},
    acceptedStatuses: ReadonlySet<number> = NO_STATUS
  ): Promise<Response> {
    if (options.signal?.aborted === true) {
      throw new Error(`Request aborted before start: ${method} ${path}`);
    }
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok || acceptedStatuses.has(response.status)) {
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
