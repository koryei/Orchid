/**
 * Zero-dependency TypeScript SDK for the Azure API Management notifications
 * API (`2022-04-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-24.json`.
 */
import type {
  NotificationCollection,
  NotificationContract,
  RecipientEmailCollection,
  RecipientEmailContract,
  RecipientUserCollection,
  RecipientUserContract,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link NotificationsClient}. */
export interface NotificationsClientOptions {
  /** Management-plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link NotificationsClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API version query value, defaults to `2022-04-01-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Paging options shared by every collection operation. */
export interface PagingOptions {
  /** Maximum number of records to return (`$top`). */
  top?: number;
  /** Number of records to skip (`$skip`). */
  skip?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-04-01-preview";

const SERVICE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATION = `${SERVICE}/notifications/{notificationName}`;
const RECIPIENT_USERS = `${NOTIFICATION}/recipientUsers`;
const RECIPIENT_EMAILS = `${NOTIFICATION}/recipientEmails`;

function assertHeaderSafe(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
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

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pagingQuery(paging?: PagingOptions): Record<string, number | undefined> {
  return { $top: paging?.top, $skip: paging?.skip };
}

/** Typed client for the Azure API Management notifications API. */
export class NotificationsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: NotificationsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query = { "api-version": this.apiVersion, ...opts.query };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderSafe(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, assertHeaderSafe(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertHeaderSafe(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `HEAD` probe returning `false` only for a 404, rethrowing everything else. */
  private async exists(
    pathTemplate: string,
    pathParams: Record<string, string>
  ): Promise<boolean> {
    try {
      await this.request<unknown>("HEAD", pathTemplate, { pathParams });
      return true;
    } catch (err) {
      if (err instanceof ApiManagementError && err.status === 404) {
        return false;
      }
      throw err;
    }
  }

  // ---- notifications ------------------------------------------------------

  /** `GET .../notifications` - Lists a collection of properties defined within a service instance. */
  listNotifications(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    paging?: PagingOptions
  ): Promise<NotificationCollection> {
    return this.request<NotificationCollection>("GET", `${SERVICE}/notifications`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName },
      query: pagingQuery(paging),
    });
  }

  /** `GET .../notifications/{notificationName}` - Gets the details of a Notification. */
  getNotification(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>("GET", NOTIFICATION, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, notificationName },
    });
  }

  /** `PUT .../notifications/{notificationName}` - Creates or updates a publisher notification. */
  createOrUpdateNotification(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string,
    options: { ifMatch?: string } = {}
  ): Promise<NotificationContract> {
    return this.request<NotificationContract>("PUT", NOTIFICATION, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, notificationName },
      headers: options.ifMatch ? { "If-Match": options.ifMatch } : undefined,
    });
  }

  // ---- notification recipient users ---------------------------------------

  /** `GET .../notifications/{notificationName}/recipientUsers` - Lists recipient users of a notification. */
  listRecipientUsers(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string
  ): Promise<RecipientUserCollection> {
    return this.request<RecipientUserCollection>("GET", RECIPIENT_USERS, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, notificationName },
    });
  }

  /** `HEAD .../recipientUsers/{userId}` - Determines if a user is subscribed to the notification. */
  checkRecipientUserExists(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string,
    userId: string
  ): Promise<boolean> {
    return this.exists(RECIPIENT_USERS + "/{userId}", {
      subscriptionId,
      resourceGroupName,
      serviceName,
      notificationName,
      userId,
    });
  }

  /** `PUT .../recipientUsers/{userId}` - Adds a user to the notification recipients. */
  addRecipientUser(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string,
    userId: string
  ): Promise<RecipientUserContract> {
    return this.request<RecipientUserContract>("PUT", RECIPIENT_USERS + "/{userId}", {
      pathParams: { subscriptionId, resourceGroupName, serviceName, notificationName, userId },
    });
  }

  /** `DELETE .../recipientUsers/{userId}` - Removes a user from the notification recipients. */
  deleteRecipientUser(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string,
    userId: string
  ): Promise<void> {
    return this.request<void>("DELETE", RECIPIENT_USERS + "/{userId}", {
      pathParams: { subscriptionId, resourceGroupName, serviceName, notificationName, userId },
    });
  }

  // ---- notification recipient emails --------------------------------------

  /** `GET .../notifications/{notificationName}/recipientEmails` - Lists recipient emails of a notification. */
  listRecipientEmails(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string
  ): Promise<RecipientEmailCollection> {
    return this.request<RecipientEmailCollection>("GET", RECIPIENT_EMAILS, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, notificationName },
    });
  }

  /** `HEAD .../recipientEmails/{email}` - Determines if an email is subscribed to the notification. */
  checkRecipientEmailExists(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string,
    email: string
  ): Promise<boolean> {
    return this.exists(RECIPIENT_EMAILS + "/{email}", {
      subscriptionId,
      resourceGroupName,
      serviceName,
      notificationName,
      email,
    });
  }

  /** `PUT .../recipientEmails/{email}` - Adds an email address to the notification recipients. */
  addRecipientEmail(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string,
    email: string
  ): Promise<RecipientEmailContract> {
    return this.request<RecipientEmailContract>("PUT", RECIPIENT_EMAILS + "/{email}", {
      pathParams: { subscriptionId, resourceGroupName, serviceName, notificationName, email },
    });
  }

  /** `DELETE .../recipientEmails/{email}` - Removes an email address from the notification recipients. */
  deleteRecipientEmail(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    notificationName: string,
    email: string
  ): Promise<void> {
    return this.request<void>("DELETE", RECIPIENT_EMAILS + "/{email}", {
      pathParams: { subscriptionId, resourceGroupName, serviceName, notificationName, email },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: `${SERVICE}/notifications`,
    operationId: "Notification_ListByService",
  },
  {
    method: "GET",
    path: NOTIFICATION,
    operationId: "Notification_Get",
  },
  {
    method: "PUT",
    path: NOTIFICATION,
    operationId: "Notification_CreateOrUpdate",
  },
  {
    method: "GET",
    path: RECIPIENT_USERS,
    operationId: "NotificationRecipientUser_ListByNotification",
  },
  {
    method: "HEAD",
    path: `${RECIPIENT_USERS}/{userId}`,
    operationId: "NotificationRecipientUser_CheckEntityExists",
  },
  {
    method: "PUT",
    path: `${RECIPIENT_USERS}/{userId}`,
    operationId: "NotificationRecipientUser_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${RECIPIENT_USERS}/{userId}`,
    operationId: "NotificationRecipientUser_Delete",
  },
  {
    method: "GET",
    path: RECIPIENT_EMAILS,
    operationId: "NotificationRecipientEmail_ListByNotification",
  },
  {
    method: "HEAD",
    path: `${RECIPIENT_EMAILS}/{email}`,
    operationId: "NotificationRecipientEmail_CheckEntityExists",
  },
  {
    method: "PUT",
    path: `${RECIPIENT_EMAILS}/{email}`,
    operationId: "NotificationRecipientEmail_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${RECIPIENT_EMAILS}/{email}`,
    operationId: "NotificationRecipientEmail_Delete",
  },
];
