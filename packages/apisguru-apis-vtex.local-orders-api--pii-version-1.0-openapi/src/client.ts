/**
 * Zero-dependency TypeScript SDK for the VTEX Orders API (PII version)
 * (`apisguru-apis-vtex.local-orders-api--pii-version-1.0-openapi`).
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
  { method: "POST", path: "/api/orders/extendsearch/orders", operationId: "ListOrders2" },
  { method: "GET", path: "/api/orders/pvt/document/{orderId}", operationId: "GetOrder2" },
  { method: "POST", path: "/api/orders/pvt/document/{orderId}/actions/start-handling", operationId: "StartHandling2" },
  { method: "POST", path: "/api/orders/pvt/document/{orderId}/cancel", operationId: "CancelOrder2" },
  { method: "POST", path: "/api/orders/pvt/document/{orderId}/invoices", operationId: "InvoiceNotification2" },
  {
    method: "POST",
    path: "/api/orders/pvt/document/{orderId}/payment/{paymentId}/notify-payment",
    operationId: "SendPaymentNotification2",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX application key, sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token, sent as `X-VTEX-API-AppToken`. */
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

/** Request body of `POST /api/orders/extendsearch/orders`. */
export interface ListOrdersRequest {
  /** Concatenated `creationDate` suffix and range in timestamp format. */
  f_creationDate: string;
  /** Number of orders per page. */
  per_page: number;
  /** Number of the page to be retrieved. */
  page: number;
  /** Full-text search for the orders. */
  q?: string;
}

/** Query filters of `POST /api/orders/extendsearch/orders`. */
export interface ListOrdersQuery {
  /** Return only orders with non `null` `invoiceInput` values. */
  f_hasInputInvoice?: boolean;
}

/** Paging details of a listed order collection. */
export interface Paging {
  readonly currentPage: number;
  readonly pages: number;
  readonly perPage: number;
  readonly total: number;
}

/** A single entry of the listed orders array. */
export interface OrderListEntry {
  readonly orderId: string;
  readonly sequence: string;
  readonly status: string;
  readonly statusDescription: string;
  readonly creationDate: string;
  readonly authorizedDate?: string | null;
  readonly clientName: string;
  readonly currencyCode: string;
  readonly origin: string;
  readonly paymentNames: string;
  readonly salesChannel: string;
  readonly totalItems: number;
  readonly totalValue: number;
  readonly orderIsComplete: boolean;
  readonly workflowInErrorState: boolean;
  readonly workflowInRetry: boolean;
  readonly affiliateId?: string | null;
  readonly marketPlaceOrderId?: string | null;
  readonly lastMessageUnread?: string | null;
  readonly ShippingEstimatedDate?: string | null;
}

/** Response body of `POST /api/orders/extendsearch/orders`. */
export interface ListOrdersResponse {
  readonly list: readonly OrderListEntry[];
  readonly facets: readonly string[];
  readonly paging: Paging;
  readonly stats: Record<string, unknown>;
}

/** An item of an order. */
export interface OrderItem {
  readonly id: string;
  readonly name: string;
  readonly quantity: number;
  readonly price: number;
  readonly sellingPrice: number;
  readonly listPrice: number;
  readonly uniqueId?: string;
  readonly seller?: string;
  readonly refId?: string;
}

/** A total line of an order. */
export interface OrderTotal {
  readonly id: string;
  readonly name: string;
  readonly value: number;
}

/** Response body of `GET /api/orders/pvt/document/{orderId}`. */
export interface OrderDetail {
  readonly orderId: string;
  readonly orderFormId?: string;
  readonly sequence: string;
  readonly status: string;
  readonly statusDescription: string;
  readonly creationDate: string;
  readonly authorizedDate?: string | null;
  readonly invoicedDate?: string | null;
  readonly lastChange?: string;
  readonly value: number;
  readonly salesChannel: string;
  readonly sellerOrderId?: string;
  readonly marketplaceOrderId?: string | null;
  readonly origin?: string;
  readonly items: readonly OrderItem[];
  readonly totals?: readonly OrderTotal[];
  readonly clientProfileData?: Record<string, unknown> | null;
  readonly shippingData?: Record<string, unknown> | null;
  readonly paymentData?: Record<string, unknown> | null;
  readonly storePreferencesData?: Record<string, unknown> | null;
}

/** Query filters of `GET /api/orders/pvt/document/{orderId}`. */
export interface GetOrderQuery {
  /** Reason for requesting unmasked data. */
  reason?: string;
}

/** Request body of `POST /api/orders/pvt/document/{orderId}/cancel`. */
export interface CancelOrderRequest {
  /** Reason for cancelling the order. */
  reason?: string;
}

/** Receipt returned by order notification endpoints. */
export interface OrderNotificationReceipt {
  readonly date: string;
  readonly orderId: string;
  readonly receipt: string | null;
}

/** An invoiced SKU. */
export interface InvoiceItem {
  readonly itemIndex: string;
  readonly price: number;
  readonly quantity: number;
}

/** Request body of `POST /api/orders/pvt/document/{orderId}/invoices`. */
export interface InvoiceNotificationRequest {
  /** `Output` for selling invoices, `Input` for return invoices. */
  type: string;
  /** Issuance date of the invoice in ISO format. */
  issuedDate: string;
  /** Number that identifies the invoice. */
  invoiceNumber: string;
  /** Total amount being invoiced in cents, as a string. */
  invoiceValue: string;
  /** SKUs being invoiced. */
  items: readonly InvoiceItem[];
  invoiceKey?: string | null;
  invoiceUrl?: string | null;
  courier?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  extraValue?: number;
  cfop?: string;
  volumes?: number;
}

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the VTEX Orders API (PII version).
 *
 * @example
 * const client = new OrchidClient({ appKey: process.env.VTEX_APP_KEY, appToken: process.env.VTEX_APP_TOKEN });
 * const order = await client.getOrder("v5195004lux-01");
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

  /** `POST /api/orders/extendsearch/orders` — list orders matching search filters. */
  async listOrders(
    body: ListOrdersRequest,
    query: ListOrdersQuery = {},
    options: RequestOptions = {}
  ): Promise<ListOrdersResponse> {
    return this.request<ListOrdersResponse>("POST", "/api/orders/extendsearch/orders", {
      query: { f_hasInputInvoice: query.f_hasInputInvoice },
      body,
      options,
    });
  }

  /** `GET /api/orders/pvt/document/{orderId}` — order details, masked unless `reason` is given. */
  async getOrder(
    orderId: string,
    query: GetOrderQuery = {},
    options: RequestOptions = {}
  ): Promise<OrderDetail> {
    return this.request<OrderDetail>("GET", `/api/orders/pvt/document/${pathSegment(orderId)}`, {
      query: { reason: query.reason },
      options,
    });
  }

  /** `POST /api/orders/pvt/document/{orderId}/actions/start-handling` — move an order to handling. */
  async startHandling(orderId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `/api/orders/pvt/document/${pathSegment(orderId)}/actions/start-handling`, {
      options,
    });
  }

  /** `POST /api/orders/pvt/document/{orderId}/cancel` — cancel an order. */
  async cancelOrder(
    orderId: string,
    body: CancelOrderRequest = {},
    options: RequestOptions = {}
  ): Promise<OrderNotificationReceipt> {
    return this.request<OrderNotificationReceipt>("POST", `/api/orders/pvt/document/${pathSegment(orderId)}/cancel`, {
      body,
      options,
    });
  }

  /** `POST /api/orders/pvt/document/{orderId}/invoices` — send invoice or tracking data. */
  async invoiceNotification(
    orderId: string,
    body: InvoiceNotificationRequest,
    options: RequestOptions = {}
  ): Promise<OrderNotificationReceipt> {
    return this.request<OrderNotificationReceipt>("POST", `/api/orders/pvt/document/${pathSegment(orderId)}/invoices`, {
      body,
      options,
    });
  }

  /** `POST /api/orders/pvt/document/{orderId}/payment/{paymentId}/notify-payment` — notify a payment. */
  async sendPaymentNotification(
    orderId: string,
    paymentId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `/api/orders/pvt/document/${pathSegment(orderId)}/payment/${pathSegment(paymentId)}/notify-payment`,
      { options }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    opts: {
      query?: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, opts.query);
    const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.appKey) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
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
          return parsed as T;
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
        opts.options.signal?.removeEventListener("abort", forwardAbort);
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
