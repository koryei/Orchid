/**
 * Zero-dependency TypeScript SDK for the Google Workspace Reseller API (v1).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  ChangePlanRequest,
  Customer,
  GoogleStandardQueryParams,
  RenewalSettings,
  ResellernotifyGetwatchdetailsResponse,
  ResellernotifyResource,
  Seats,
  Subscription,
  Subscriptions,
} from "./types";

/** Default API origin for the Reseller API. */
export const DEFAULT_BASE_URL = "https://reseller.googleapis.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query string values accepted by the SDK. */
export type QueryValue = string | number | boolean | undefined;

/** Query parameters of every operation, including the shared Google set. */
export type QueryParams = GoogleStandardQueryParams & Record<string, QueryValue>;

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link ResellerClient}. */
export interface ResellerClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth 2.0 access token or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Query parameters merged into every request (for example an API `key`). */
  query?: QueryParams;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
  query?: QueryParams;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

function endpoint(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

const CUSTOMERS = "/apps/reseller/v1/customers";
const CUSTOMER = `${CUSTOMERS}/{customerId}`;
const CUSTOMER_SUBSCRIPTIONS = `${CUSTOMER}/subscriptions`;
const CUSTOMER_SUBSCRIPTION = `${CUSTOMER_SUBSCRIPTIONS}/{subscriptionId}`;
const RESELLERNOTIFY = "/apps/reseller/v1/resellernotify";

const EP_CUSTOMERS_INSERT = endpoint("POST", CUSTOMERS, "reseller.customers.insert");
const EP_CUSTOMERS_GET = endpoint("GET", CUSTOMER, "reseller.customers.get");
const EP_CUSTOMERS_PATCH = endpoint("PATCH", CUSTOMER, "reseller.customers.patch");
const EP_CUSTOMERS_UPDATE = endpoint("PUT", CUSTOMER, "reseller.customers.update");
const EP_SUBSCRIPTIONS_INSERT = endpoint("POST", CUSTOMER_SUBSCRIPTIONS, "reseller.subscriptions.insert");
const EP_SUBSCRIPTIONS_DELETE = endpoint("DELETE", CUSTOMER_SUBSCRIPTION, "reseller.subscriptions.delete");
const EP_SUBSCRIPTIONS_GET = endpoint("GET", CUSTOMER_SUBSCRIPTION, "reseller.subscriptions.get");
const EP_SUBSCRIPTIONS_ACTIVATE = endpoint("POST", `${CUSTOMER_SUBSCRIPTION}/activate`, "reseller.subscriptions.activate");
const EP_SUBSCRIPTIONS_CHANGE_PLAN = endpoint(
  "POST",
  `${CUSTOMER_SUBSCRIPTION}/changePlan`,
  "reseller.subscriptions.changePlan",
);
const EP_SUBSCRIPTIONS_CHANGE_RENEWAL = endpoint(
  "POST",
  `${CUSTOMER_SUBSCRIPTION}/changeRenewalSettings`,
  "reseller.subscriptions.changeRenewalSettings",
);
const EP_SUBSCRIPTIONS_CHANGE_SEATS = endpoint(
  "POST",
  `${CUSTOMER_SUBSCRIPTION}/changeSeats`,
  "reseller.subscriptions.changeSeats",
);
const EP_SUBSCRIPTIONS_START_PAID = endpoint(
  "POST",
  `${CUSTOMER_SUBSCRIPTION}/startPaidService`,
  "reseller.subscriptions.startPaidService",
);
const EP_SUBSCRIPTIONS_SUSPEND = endpoint("POST", `${CUSTOMER_SUBSCRIPTION}/suspend`, "reseller.subscriptions.suspend");
const EP_SUBSCRIPTIONS_LIST = endpoint("GET", "/apps/reseller/v1/subscriptions", "reseller.subscriptions.list");
const EP_NOTIFY_WATCH = endpoint("GET", `${RESELLERNOTIFY}/getwatchdetails`, "reseller.resellernotify.getwatchdetails");
const EP_NOTIFY_REGISTER = endpoint("POST", `${RESELLERNOTIFY}/register`, "reseller.resellernotify.register");
const EP_NOTIFY_UNREGISTER = endpoint("POST", `${RESELLERNOTIFY}/unregister`, "reseller.resellernotify.unregister");

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_CUSTOMERS_INSERT,
  EP_CUSTOMERS_GET,
  EP_CUSTOMERS_PATCH,
  EP_CUSTOMERS_UPDATE,
  EP_SUBSCRIPTIONS_INSERT,
  EP_SUBSCRIPTIONS_DELETE,
  EP_SUBSCRIPTIONS_GET,
  EP_SUBSCRIPTIONS_ACTIVATE,
  EP_SUBSCRIPTIONS_CHANGE_PLAN,
  EP_SUBSCRIPTIONS_CHANGE_RENEWAL,
  EP_SUBSCRIPTIONS_CHANGE_SEATS,
  EP_SUBSCRIPTIONS_START_PAID,
  EP_SUBSCRIPTIONS_SUSPEND,
  EP_SUBSCRIPTIONS_LIST,
  EP_NOTIFY_WATCH,
  EP_NOTIFY_REGISTER,
  EP_NOTIFY_UNREGISTER,
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function appendQuery(url: URL, params: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined) continue;
    url.searchParams.set(key, typeof value === "boolean" ? String(value) : String(value));
  }
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const candidate = body as { error?: { message?: unknown }; message?: unknown };
    const nested = candidate.error?.message;
    if (typeof nested === "string" && nested.length > 0) return nested;
    if (typeof candidate.message === "string" && candidate.message.length > 0) return candidate.message;
  }
  return undefined;
}

/** Client for the Google Workspace Reseller API. */
export class ResellerClient {
  readonly baseUrl: string;
  private readonly config: ResellerClientConfig;

  constructor(config: ResellerClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(
    spec: EndpointSpec,
    pathParams?: Record<string, string | number | boolean>,
    query?: QueryParams,
  ): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = spec.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, this.config.query);
    appendQuery(url, query);
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    spec: EndpointSpec,
    options: RequestOptions & {
      body?: unknown;
      pathParams?: Record<string, string | number | boolean>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(spec, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Orders a new customer's account. */
  insertCustomer(
    body: Customer,
    query?: QueryParams & { customerAuthToken?: string },
    options?: RequestOptions,
  ): Promise<Customer> {
    return this.request<Customer>(EP_CUSTOMERS_INSERT, { ...options, body, query });
  }

  /** Gets a customer account by primary domain name or unique identifier. */
  getCustomer(customerId: string, query?: QueryParams, options?: RequestOptions): Promise<Customer> {
    return this.request<Customer>(EP_CUSTOMERS_GET, { ...options, pathParams: { customerId }, query });
  }

  /** Updates a customer account's settings using patch semantics. */
  patchCustomer(
    customerId: string,
    body: Customer,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Customer> {
    return this.request<Customer>(EP_CUSTOMERS_PATCH, { ...options, body, pathParams: { customerId }, query });
  }

  /** Updates a customer account's settings. */
  updateCustomer(
    customerId: string,
    body: Customer,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Customer> {
    return this.request<Customer>(EP_CUSTOMERS_UPDATE, { ...options, body, pathParams: { customerId }, query });
  }

  /** Creates or transfers a subscription for a customer. */
  insertSubscription(
    customerId: string,
    body: Subscription,
    query?: QueryParams & { action?: "actionUnspecified" | "buy" | "switch"; customerAuthToken?: string; sourceSkuId?: string },
    options?: RequestOptions,
  ): Promise<Subscription> {
    return this.request<Subscription>(EP_SUBSCRIPTIONS_INSERT, {
      ...options,
      body,
      pathParams: { customerId },
      query,
    });
  }

  /** Cancels, suspends, or transfers a subscription to direct. */
  deleteSubscription(
    customerId: string,
    subscriptionId: string,
    deletionType: "deletion_type_undefined" | "cancel" | "transfer_to_direct",
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<void> {
    return this.request<void>(EP_SUBSCRIPTIONS_DELETE, {
      ...options,
      pathParams: { customerId, subscriptionId },
      query: { ...query, deletionType },
    });
  }

  /** Gets a specific subscription. */
  getSubscription(
    customerId: string,
    subscriptionId: string,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Subscription> {
    return this.request<Subscription>(EP_SUBSCRIPTIONS_GET, {
      ...options,
      pathParams: { customerId, subscriptionId },
      query,
    });
  }

  /** Activates a subscription previously suspended by the reseller. */
  activateSubscription(
    customerId: string,
    subscriptionId: string,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Subscription> {
    return this.request<Subscription>(EP_SUBSCRIPTIONS_ACTIVATE, {
      ...options,
      pathParams: { customerId, subscriptionId },
      query,
    });
  }

  /** Updates a subscription plan. */
  changeSubscriptionPlan(
    customerId: string,
    subscriptionId: string,
    body: ChangePlanRequest,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Subscription> {
    return this.request<Subscription>(EP_SUBSCRIPTIONS_CHANGE_PLAN, {
      ...options,
      body,
      pathParams: { customerId, subscriptionId },
      query,
    });
  }

  /** Updates a user license's renewal settings. */
  changeSubscriptionRenewalSettings(
    customerId: string,
    subscriptionId: string,
    body: RenewalSettings,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Subscription> {
    return this.request<Subscription>(EP_SUBSCRIPTIONS_CHANGE_RENEWAL, {
      ...options,
      body,
      pathParams: { customerId, subscriptionId },
      query,
    });
  }

  /** Updates a subscription's user license settings. */
  changeSubscriptionSeats(
    customerId: string,
    subscriptionId: string,
    body: Seats,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Subscription> {
    return this.request<Subscription>(EP_SUBSCRIPTIONS_CHANGE_SEATS, {
      ...options,
      body,
      pathParams: { customerId, subscriptionId },
      query,
    });
  }

  /** Immediately moves a 30-day free trial subscription to a paid service. */
  startPaidService(
    customerId: string,
    subscriptionId: string,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Subscription> {
    return this.request<Subscription>(EP_SUBSCRIPTIONS_START_PAID, {
      ...options,
      pathParams: { customerId, subscriptionId },
      query,
    });
  }

  /** Suspends an active subscription. */
  suspendSubscription(
    customerId: string,
    subscriptionId: string,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Subscription> {
    return this.request<Subscription>(EP_SUBSCRIPTIONS_SUSPEND, {
      ...options,
      pathParams: { customerId, subscriptionId },
      query,
    });
  }

  /** Lists subscriptions managed by the reseller. */
  listSubscriptions(
    query?: QueryParams & {
      customerAuthToken?: string;
      customerId?: string;
      customerNamePrefix?: string;
      maxResults?: number;
      pageToken?: string;
    },
    options?: RequestOptions,
  ): Promise<Subscriptions> {
    return this.request<Subscriptions>(EP_SUBSCRIPTIONS_LIST, { ...options, query });
  }

  /** Returns all the details of the watch corresponding to the reseller. */
  getWatchDetails(query?: QueryParams, options?: RequestOptions): Promise<ResellernotifyGetwatchdetailsResponse> {
    return this.request<ResellernotifyGetwatchdetailsResponse>(EP_NOTIFY_WATCH, { ...options, query });
  }

  /** Registers a reseller for receiving notifications. */
  registerResellerNotify(
    query?: QueryParams & { serviceAccountEmailAddress?: string },
    options?: RequestOptions,
  ): Promise<ResellernotifyResource> {
    return this.request<ResellernotifyResource>(EP_NOTIFY_REGISTER, { ...options, query });
  }

  /** Unregisters a reseller for receiving notifications. */
  unregisterResellerNotify(
    query?: QueryParams & { serviceAccountEmailAddress?: string },
    options?: RequestOptions,
  ): Promise<ResellernotifyResource> {
    return this.request<ResellernotifyResource>(EP_NOTIFY_UNREGISTER, { ...options, query });
  }
}

/** Create a {@link ResellerClient}. */
export function createClient(config: ResellerClientConfig = {}): ResellerClient {
  return new ResellerClient(config);
}
