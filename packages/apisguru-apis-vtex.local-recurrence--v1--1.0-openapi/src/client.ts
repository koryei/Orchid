/**
 * Zero-dependency TypeScript SDK for the VTEX Subscription (Recurrence) v1 API
 * (`apisguru-apis-vtex.local-recurrence--v1--1.0-openapi`).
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
  { method: "GET", path: "/subscriptions", operationId: "GetRecurrencebyemail" },
  { method: "PUT", path: "/subscriptions", operationId: "Updaterecurrence" },
  { method: "GET", path: "/subscriptions/me", operationId: "Getselfrecurrence" },
  { method: "GET", path: "/subscriptions/settings", operationId: "Getrecurrencesettings" },
  { method: "PUT", path: "/subscriptions/settings", operationId: "Updaterecurrencesettings" },
  { method: "GET", path: "/subscriptions/{recurrenceId}", operationId: "GetRecurrencebyrecurrenceId" },
  { method: "PATCH", path: "/subscriptions/{recurrenceId}", operationId: "Updatepartialrecurrence" },
  {
    method: "GET",
    path: "/subscriptions/{recurrenceId}/addresses",
    operationId: "Getrecurrenceaddresses",
  },
  { method: "POST", path: "/subscriptions/{recurrenceId}/items", operationId: "Addrecurrenceitem" },
  { method: "PATCH", path: "/subscriptions/{recurrenceId}/reindex", operationId: "Reindexrecurrence" },
  { method: "GET", path: "/subscriptions/{recurrenceid}/accounts", operationId: "Getpaymentaccounts" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Interval and period of a subscription cycle. */
export interface Frequency {
  readonly interval: number;
  readonly periodicity: string;
}

/** One item attached to a subscription. */
export interface Item {
  readonly frequency: Frequency;
  readonly quantity: number;
  readonly seller: string;
  readonly shippingAddressId: string;
  readonly sku: string;
}

/** Item payload accepted when adding an item to a subscription. */
export type AddrecurrenceitemRequest = Item;

/** Payload of `PUT /subscriptions`. */
export interface UpdaterecurrenceRequest {
  readonly deliveryDay: number;
  readonly deliveryWeekday: string;
  readonly email: string;
  readonly items: readonly Item[];
  readonly paymentAccountId: string;
}

/** Payload of `PUT /subscriptions/settings`. */
export interface UpdaterecurrencesettingsRequest {
  readonly salesChannel: string;
  readonly defaultSLA: string;
}

/** Payload of `PATCH /subscriptions/{recurrenceId}`. */
export interface UpdatepartialrecurrenceRequest {
  readonly deliveryDay: number;
  readonly deliveryWeekday: string;
  readonly status: string;
}

/** Payload of `PATCH /subscriptions/{recurrenceId}/reindex`. */
export interface ReindexrecurrenceRequest {
  readonly frequency: Frequency;
}

/** Parameters accepted by {@link OrchidClient.getSubscriptions}. */
export interface SubscriptionsParams {
  /** Filter subscriptions by the customer email. */
  email?: string;
  /** Filter subscriptions that failed on the last execution cycle. */
  cycleStatus?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX application key sent as the `X-VTEX-API-AppKey` header. */
  appKey?: string;
  /** VTEX application token sent as the `X-VTEX-API-AppToken` header. */
  appToken?: string;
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

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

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

function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function serializeBody(body: unknown): string {
  return JSON.stringify(body, (key: string, value: unknown) =>
    UNSAFE_KEYS.has(key) ? undefined : value
  );
}

/**
 * Typed client for the VTEX Subscription (Recurrence) v1 API.
 *
 * @example
 * const client = new OrchidClient({ appKey: "key", appToken: "token" });
 * const me = await client.getSelfSubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly appToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appToken = options.appToken;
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

  /** `GET /subscriptions` — list subscriptions, optionally filtered. */
  async getSubscriptions(
    params: SubscriptionsParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/subscriptions", {
      query: { email: params.email, cycleStatus: params.cycleStatus },
      options,
    });
  }

  /** `PUT /subscriptions` — update a subscription. */
  async updateSubscription(
    body: UpdaterecurrenceRequest,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", "/subscriptions", { body, options });
  }

  /** `GET /subscriptions/me` — details of the caller's own subscription. */
  async getSelfSubscription(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/subscriptions/me", { options });
  }

  /** `GET /subscriptions/settings` — store subscription settings. */
  async getSettings(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/subscriptions/settings", { options });
  }

  /** `PUT /subscriptions/settings` — update store subscription settings. */
  async updateSettings(
    body: UpdaterecurrencesettingsRequest,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", "/subscriptions/settings", { body, options });
  }

  /** `GET /subscriptions/{recurrenceId}` — subscription by id. */
  async getSubscription(recurrenceId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/subscriptions/${encodePathValue(recurrenceId)}`, { options });
  }

  /** `PATCH /subscriptions/{recurrenceId}` — partially update a subscription. */
  async updateSubscriptionPartial(
    recurrenceId: string,
    body: UpdatepartialrecurrenceRequest,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PATCH", `/subscriptions/${encodePathValue(recurrenceId)}`, {
      body,
      options,
    });
  }

  /** `GET /subscriptions/{recurrenceId}/addresses` — addresses of a subscription. */
  async getAddresses(recurrenceId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/subscriptions/${encodePathValue(recurrenceId)}/addresses`, {
      options,
    });
  }

  /** `POST /subscriptions/{recurrenceId}/items` — add items to a subscription. */
  async addItem(
    recurrenceId: string,
    body: readonly AddrecurrenceitemRequest[],
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", `/subscriptions/${encodePathValue(recurrenceId)}/items`, {
      body,
      options,
    });
  }

  /** `PATCH /subscriptions/{recurrenceId}/reindex` — change the cycle frequency. */
  async reindex(
    recurrenceId: string,
    body: readonly ReindexrecurrenceRequest[],
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PATCH", `/subscriptions/${encodePathValue(recurrenceId)}/reindex`, {
      body,
      options,
    });
  }

  /** `GET /subscriptions/{recurrenceid}/accounts` — payment accounts of a subscription. */
  async getPaymentAccounts(recurrenceId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/subscriptions/${encodePathValue(recurrenceId)}/accounts`, {
      options,
    });
  }

  private async request(
    method: string,
    path: string,
    init: {
      query?: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<unknown> {
    const url = this.buildUrl(path, init.query);
    const options = init.options;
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        if (this.appKey !== undefined) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken !== undefined) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        }
        const payload = init.body === undefined ? undefined : serializeBody(init.body);
        if (payload !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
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
