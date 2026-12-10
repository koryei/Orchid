/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * Subscription API (api-version 2019-01-01).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const API_VERSION = "2019-01-01";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  subscriptionId?: string;
  token?: string;
  getToken?: () => Promise<string | undefined> | string | undefined;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, unknown>;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
  onResponse?: (headers: Headers) => void;
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ code?: string; message?: string; target?: string }>;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfter?: number;
  constructor(message: string, status: number, body: unknown, retryAfter?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    if (retryAfter !== undefined) {
      this.retryAfter = retryAfter;
    }
  }
}

export interface SubscriptionState {
  allowTracing?: boolean;
  createdDate?: string;
  displayName?: string;
  endDate?: string;
  expirationDate?: string;
  notificationDate?: string;
  ownerId?: string;
  primaryKey?: string;
  scope?: string;
  secondaryKey?: string;
  startDate?: string;
  state?: "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";
  stateComment?: string;
}

export interface SubscriptionContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: SubscriptionState;
}

export interface SubscriptionListResponse {
  nextLink?: string;
  value?: SubscriptionContract[];
}

export interface SubscriptionCreateParameters {
  properties?: {
    allowTracing?: boolean;
    displayName?: string;
    ownerId?: string;
    primaryKey?: string;
    scope?: string;
    secondaryKey?: string;
    state?: "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";
  };
}

export interface SubscriptionUpdateParameters {
  properties?: {
    allowTracing?: boolean;
    displayName?: string;
    expirationDate?: string;
    ownerId?: string;
    primaryKey?: string;
    scope?: string;
    secondaryKey?: string;
    state?: "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";
    stateComment?: string;
  };
}

export interface SubscriptionListOptions {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  filter?: string;
  top?: number;
  skip?: number;
}

export interface SubscriptionKeyOptions {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  sid: string;
}

export interface SubscriptionGetOptions extends SubscriptionKeyOptions {}
export interface SubscriptionDeleteOptions extends SubscriptionKeyOptions {}
export interface SubscriptionGetEntityTagOptions extends SubscriptionKeyOptions {}

export interface SubscriptionRegenerateKeyOptions extends SubscriptionKeyOptions {}

export interface SubscriptionUpdateOptions extends SubscriptionKeyOptions {
  ifMatch: string;
  notify?: boolean;
  appType?: "portal" | "developerPortal";
  parameters: SubscriptionUpdateParameters;
}

export interface SubscriptionCreateOrUpdateOptions extends SubscriptionKeyOptions {
  parameters: SubscriptionCreateParameters;
  ifMatch?: string;
  notify?: boolean;
  appType?: "portal" | "developerPortal";
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const ITEM_BASE = `${SERVICE_BASE}/{sid}`;

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_BASE, operationId: "Subscription_List" },
  { method: "DELETE", path: ITEM_BASE, operationId: "Subscription_Delete" },
  { method: "GET", path: ITEM_BASE, operationId: "Subscription_Get" },
  { method: "HEAD", path: ITEM_BASE, operationId: "Subscription_GetEntityTag" },
  { method: "PATCH", path: ITEM_BASE, operationId: "Subscription_Update" },
  { method: "PUT", path: ITEM_BASE, operationId: "Subscription_CreateOrUpdate" },
  { method: "POST", path: `${ITEM_BASE}/regeneratePrimaryKey`, operationId: "Subscription_RegeneratePrimaryKey" },
  { method: "POST", path: `${ITEM_BASE}/regenerateSecondaryKey`, operationId: "Subscription_RegenerateSecondaryKey" },
] as const;

export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, unknown>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export class SubscriptionsClient {
  private readonly config: ClientConfig;

  constructor(config: ClientConfig = {}) {
    this.config = config;
  }

  private get baseUrl(): string {
    return this.config.baseUrl ?? DEFAULT_BASE_URL;
  }

  private get apiVersion(): string {
    return this.config.apiVersion ?? API_VERSION;
  }

  private async authHeader(): Promise<string | undefined> {
    if (this.config.getToken) {
      const token = await this.config.getToken();
      if (token) return `Bearer ${token}`;
    }
    if (this.config.token) return `Bearer ${this.config.token}`;
    return undefined;
  }

  private commonPathParams(opts: {
    subscriptionId: string;
    resourceGroupName: string;
    serviceName: string;
    sid?: string;
  }): Record<string, string> {
    const params: Record<string, string> = {
      subscriptionId: opts.subscriptionId,
      resourceGroupName: opts.resourceGroupName,
      serviceName: opts.serviceName,
    };
    if (opts.sid !== undefined) params.sid = opts.sid;
    return params;
  }

  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = this.config.timeoutMs ?? 15_000;
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(opts.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));

      let body: string | undefined;
      if (opts.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(opts.body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const outerSignal = opts.signal;
      const onAbort = (): void => controller.abort();
      if (outerSignal) {
        if (outerSignal.aborted) controller.abort();
        else outerSignal.addEventListener("abort", onAbort, { once: true });
      }
      try {
        const response = await fetchFn(url, { method, headers, body, signal: controller.signal });
        clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown;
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
          opts.onResponse?.(response.headers);
          return parsed as T;
        }
        const retryAfterRaw = response.headers.get("Retry-After");
        const retryAfter = retryAfterRaw ? Number(retryAfterRaw) : undefined;
        if (isRetryable(response.status) && attempt < maxRetries) {
          const delay =
            retryAfter !== undefined && !Number.isNaN(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2000)
              : baseDelayMs * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed, retryAfter);
      } catch (error) {
        clearTimeout(timer);
        lastError = error;
        if (error instanceof ApiError && !isRetryable(error.status)) {
          throw error;
        }
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * Math.pow(2, attempt)));
          continue;
        }
        throw error;
      } finally {
        if (outerSignal) outerSignal.removeEventListener("abort", onAbort);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Request failed");
  }

  /** Subscription_List: lists all subscriptions of the service instance. */
  listSubscriptions(opts: SubscriptionListOptions): Promise<SubscriptionListResponse> {
    return this.request<SubscriptionListResponse>("GET", SERVICE_BASE, {
      pathParams: this.commonPathParams(opts),
      query: { "$filter": opts.filter, "$top": opts.top, "$skip": opts.skip, "api-version": this.apiVersion },
    });
  }

  /** Subscription_Get: gets the specified Subscription entity. */
  getSubscription(opts: SubscriptionGetOptions): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>("GET", ITEM_BASE, {
      pathParams: this.commonPathParams(opts),
      query: { "api-version": this.apiVersion },
    });
  }

  /** Subscription_GetEntityTag: gets the entity state (ETag) version. */
  async getSubscriptionEntityTag(opts: SubscriptionGetEntityTagOptions): Promise<{ etag: string | undefined }> {
    const meta: { etag?: string } = {};
    await this.request<undefined>("HEAD", ITEM_BASE, {
      pathParams: this.commonPathParams(opts),
      query: { "api-version": this.apiVersion },
      onResponse: (headers) => {
        meta.etag = headers.get("ETag") ?? undefined;
      },
    });
    return { etag: meta.etag };
  }

  /** Subscription_Delete: deletes the specified subscription. */
  deleteSubscription(opts: SubscriptionDeleteOptions): Promise<void> {
    return this.request<void>("DELETE", ITEM_BASE, {
      pathParams: this.commonPathParams(opts),
      headers: { "If-Match": "*" },
      query: { "api-version": this.apiVersion },
    });
  }

  /** Subscription_Update: updates the details of a subscription. */
  updateSubscription(opts: SubscriptionUpdateOptions): Promise<void> {
    return this.request<void>("PATCH", ITEM_BASE, {
      pathParams: this.commonPathParams(opts),
      headers: { "If-Match": opts.ifMatch },
      query: { notify: opts.notify, appType: opts.appType, "api-version": this.apiVersion },
      body: opts.parameters,
    });
  }

  /** Subscription_CreateOrUpdate: creates or updates a subscription. */
  createOrUpdateSubscription(opts: SubscriptionCreateOrUpdateOptions): Promise<SubscriptionContract> {
    const headers: Record<string, string> = {};
    if (opts.ifMatch !== undefined) headers["If-Match"] = opts.ifMatch;
    return this.request<SubscriptionContract>("PUT", ITEM_BASE, {
      pathParams: this.commonPathParams(opts),
      headers,
      query: { notify: opts.notify, appType: opts.appType, "api-version": this.apiVersion },
      body: opts.parameters,
    });
  }

  /** Subscription_RegeneratePrimaryKey: regenerates the primary key. */
  regeneratePrimaryKey(opts: SubscriptionRegenerateKeyOptions): Promise<void> {
    return this.request<void>("POST", `${ITEM_BASE}/regeneratePrimaryKey`, {
      pathParams: this.commonPathParams(opts),
      query: { "api-version": this.apiVersion },
    });
  }

  /** Subscription_RegenerateSecondaryKey: regenerates the secondary key. */
  regenerateSecondaryKey(opts: SubscriptionRegenerateKeyOptions): Promise<void> {
    return this.request<void>("POST", `${ITEM_BASE}/regenerateSecondaryKey`, {
      pathParams: this.commonPathParams(opts),
      query: { "api-version": this.apiVersion },
    });
  }
}

export function createClient(config: ClientConfig = {}): SubscriptionsClient {
  return new SubscriptionsClient(config);
}
