/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscriptions
 * REST API (2017-03-01). Uses only Web Standards: fetch, URL, Headers,
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type SubscriptionState = "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";

export type NotifyOption = "False" | "True";

export interface SubscriptionContractProperties {
  /** Subscription creation date (ISO 8601). */
  createdDate?: string;
  /** Date when subscription was cancelled or expired. */
  endDate?: string;
  /** Subscription expiration date. */
  expirationDate?: string;
  /** The name of the subscription, or null if the subscription has no name. */
  name?: string;
  /** Upcoming subscription expiration notification date. */
  notificationDate?: string;
  /** Subscription primary key. */
  primaryKey: string;
  /** The product resource identifier of the subscribed product. */
  productId: string;
  /** Subscription secondary key. */
  secondaryKey: string;
  /** Subscription activation date. */
  startDate?: string;
  /** Subscription state. */
  state: SubscriptionState;
  /** Optional subscription comment added by an administrator. */
  stateComment?: string;
  /** The user resource identifier of the subscription owner. */
  userId: string;
}

export interface SubscriptionContract extends SubscriptionContractProperties {
  /** Identifier of the Subscription. */
  id?: string;
}

export interface SubscriptionCollection {
  /** Total number of entities. */
  count?: number;
  /** Next page link if any. */
  nextLink?: string;
  /** Page values. */
  value?: SubscriptionContract[];
}

export interface SubscriptionCreateParameters {
  /** Subscription name. */
  name?: string;
  /** Primary subscription key. Generated automatically when omitted. */
  primaryKey?: string;
  /** Product (product id path) for which subscription is being created. */
  productId: string;
  /** Secondary subscription key. Generated automatically when omitted. */
  secondaryKey?: string;
  /** Initial subscription state. */
  state?: SubscriptionState;
  /** User (user id path) for whom subscription is being created. */
  userId: string;
}

export interface SubscriptionUpdateParameters {
  /** Subscription expiration date. */
  expirationDate?: string;
  /** Subscription name. */
  name?: string;
  /** Primary subscription key. */
  primaryKey?: string;
  /** Product identifier path: /products/{productId} */
  productId?: string;
  /** Secondary subscription key. */
  secondaryKey?: string;
  /** Subscription state. */
  state?: SubscriptionState;
  /** Comments describing subscription state change by the administrator. */
  stateComment?: string;
  /** User identifier path: /users/{uid} */
  userId?: string;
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

export interface SubscriptionIdParams {
  sid: string;
}

export interface ListSubscriptionsParams {
  filter?: string;
  top?: number;
  skip?: number;
}

export interface CreateOrUpdateSubscriptionParams extends SubscriptionIdParams {
  body: SubscriptionCreateParameters;
  notify?: NotifyOption;
}

export interface UpdateSubscriptionParams extends SubscriptionIdParams {
  body: SubscriptionUpdateParameters;
  notify?: NotifyOption;
}

export interface DeleteSubscriptionParams extends SubscriptionIdParams {
  ifMatch: string;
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

const SUBSCRIPTIONS_BASE = "/subscriptions";
const SUBSCRIPTION_BASE = `${SUBSCRIPTIONS_BASE}/{sid}`;
const REGENERATE_PRIMARY_BASE = `${SUBSCRIPTION_BASE}/regeneratePrimaryKey`;
const REGENERATE_SECONDARY_BASE = `${SUBSCRIPTION_BASE}/regenerateSecondaryKey`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: SUBSCRIPTIONS_BASE, operationId: "Subscription_List" },
  { method: "DELETE", path: SUBSCRIPTION_BASE, operationId: "Subscription_Delete" },
  { method: "GET", path: SUBSCRIPTION_BASE, operationId: "Subscription_Get" },
  { method: "PATCH", path: SUBSCRIPTION_BASE, operationId: "Subscription_Update" },
  { method: "PUT", path: SUBSCRIPTION_BASE, operationId: "Subscription_CreateOrUpdate" },
  { method: "POST", path: REGENERATE_PRIMARY_BASE, operationId: "Subscription_RegeneratePrimaryKey" },
  { method: "POST", path: REGENERATE_SECONDARY_BASE, operationId: "Subscription_RegenerateSecondaryKey" },
];

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2017-03-01";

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

function requireHeaderSafe(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${name} header value`);
  }
  return value;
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

export class ApiManagementSubscriptionsClient {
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
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<RawResult<T>> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, requireHeaderSafe(key, value));
      }
      for (const [key, value] of Object.entries(extraHeaders ?? {})) {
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const result = await this.send<T>(method, path, query, body, extraHeaders);
    return result.data;
  }

  private static sidParams(params: SubscriptionIdParams): Record<string, string> {
    return { sid: requireValue("sid", params.sid) };
  }

  /** Lists all subscriptions of the API Management service instance. */
  async listSubscriptions(params: ListSubscriptionsParams = {}): Promise<SubscriptionCollection | undefined> {
    return this.request<SubscriptionCollection | undefined>("GET", SUBSCRIPTIONS_BASE, {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
    });
  }

  /** Gets the specified Subscription entity. */
  async getSubscription(params: SubscriptionIdParams): Promise<SubscriptionContract | undefined> {
    return this.request<SubscriptionContract | undefined>(
      "GET",
      buildPath(SUBSCRIPTION_BASE, ApiManagementSubscriptionsClient.sidParams(params)),
      {}
    );
  }

  /** Creates or updates the subscription of the specified user to the specified product. */
  async createOrUpdateSubscription(params: CreateOrUpdateSubscriptionParams): Promise<SubscriptionContract | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<SubscriptionContract | undefined>(
      "PUT",
      buildPath(SUBSCRIPTION_BASE, ApiManagementSubscriptionsClient.sidParams(params)),
      { notify: params.notify },
      params.body
    );
  }

  /** Updates the details of a subscription specified by its identifier. */
  async updateSubscription(params: UpdateSubscriptionParams): Promise<void> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.request<undefined>(
      "PATCH",
      buildPath(SUBSCRIPTION_BASE, ApiManagementSubscriptionsClient.sidParams(params)),
      { notify: params.notify },
      params.body
    );
  }

  /** Deletes the specified subscription. */
  async deleteSubscription(params: DeleteSubscriptionParams): Promise<void> {
    const ifMatch = requireHeaderSafe("If-Match", requireValue("ifMatch", params.ifMatch));
    await this.request<undefined>(
      "DELETE",
      buildPath(SUBSCRIPTION_BASE, ApiManagementSubscriptionsClient.sidParams(params)),
      {},
      undefined,
      { "If-Match": ifMatch }
    );
  }

  /** Regenerates the primary key of an existing subscription. */
  async regeneratePrimaryKey(params: SubscriptionIdParams): Promise<void> {
    await this.request<undefined>(
      "POST",
      buildPath(REGENERATE_PRIMARY_BASE, ApiManagementSubscriptionsClient.sidParams(params)),
      {}
    );
  }

  /** Regenerates the secondary key of an existing subscription. */
  async regenerateSecondaryKey(params: SubscriptionIdParams): Promise<void> {
    await this.request<undefined>(
      "POST",
      buildPath(REGENERATE_SECONDARY_BASE, ApiManagementSubscriptionsClient.sidParams(params)),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementSubscriptionsClient {
  return new ApiManagementSubscriptionsClient(options);
}
