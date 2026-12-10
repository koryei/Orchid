/**
 * Zero-dependency TypeScript SDK for the GoDaddy Orders API
 * (`apisguru-apis-ote-godaddy.com-orders-1.0.0-openapi`).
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
  { method: "GET", path: "/v1/orders", operationId: "list" },
  { method: "GET", path: "/v1/orders/{orderId}", operationId: "get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Property names accepted by the `sort` query parameter of `list`. */
export type OrderSort =
  | "createdAt"
  | "-createdAt"
  | "orderId"
  | "-orderId"
  | "pricing.total"
  | "-pricing.total";

/** One entry of the `fields` array of an API error. */
export interface ErrorField {
  readonly code: string;
  readonly message?: string;
  readonly path: string;
  readonly pathRelated?: string;
}

/** Error envelope returned for 400/401/403/404/500/504 responses. */
export interface ApiErrorBody {
  readonly code: string;
  readonly message?: string;
  readonly fields?: readonly ErrorField[];
}

/** Rate-limit error envelope returned for 429 responses. */
export interface ApiLimitErrorBody extends ApiErrorBody {
  readonly retryAfterSec: number;
}

/** Postal address of a contact. */
export interface Address {
  readonly address1: string;
  readonly address2?: string;
  readonly city: string;
  readonly state: string;
  readonly postalCode: string;
  readonly country: string;
}

/** Person or organisation associated with an order. */
export interface Contact {
  readonly nameFirst: string;
  readonly nameLast: string;
  readonly nameMiddle?: string;
  readonly email: string;
  readonly phone: string;
  readonly fax?: string;
  readonly jobTitle?: string;
  readonly organization?: string;
  readonly addressMailing: Address;
}

/** Billing party of an order. */
export interface BillTo {
  readonly contact: Contact;
  readonly taxId?: string;
}

/** Fees charged on top of an order subtotal. */
export interface OrderFee {
  readonly total: number;
  readonly icann?: number;
}

/** Pricing of a single line item. */
export interface LineItemPricing {
  readonly subtotal: number;
  readonly list: number;
  readonly savings: number;
  readonly sale: number;
  readonly discount: number;
  readonly taxes: number;
  readonly fees: OrderFee;
  readonly unit: Record<string, unknown>;
}

/** Tax collector responsible for a line item. */
export interface LineItemTaxCollector {
  readonly taxCollectorId: number;
}

/** One purchased product within an order. */
export interface LineItem {
  readonly label: string;
  readonly quantity: number;
  readonly pricing: LineItemPricing;
  readonly domains?: readonly string[];
  readonly period?: number;
  readonly periodUnit?: "MONTH" | "QUARTER" | "SEMI_ANNUAL" | "YEAR" | "ONE_TIME";
  readonly pfid?: number;
  readonly taxCollector?: LineItemTaxCollector;
}

/** Payment applied to an order. */
export interface Payment {
  readonly paymentProfileId: string;
  readonly amount: number;
  readonly category: "CREDIT_CARD" | "PAYPAL" | "ACH" | "GIFT_CARD" | "IN_STORE_CREDIT" | "PREPAID";
  readonly subcategory?:
    | "CHECKING_PERSONAL"
    | "CHECKING_BUSINESS"
    | "VISA"
    | "MASTER_CARD"
    | "AMEX"
    | "JCB"
    | "UNIONPAY";
}

/** Tax detail of the whole order. */
export interface LineItemPricingTaxDetail {
  readonly amount: number;
  readonly rate: number;
}

/** Pricing of the whole order. */
export interface OrderPricing {
  readonly total: number;
  readonly subtotal: number;
  readonly list: number;
  readonly savings: number;
  readonly discount: number;
  readonly taxes: number;
  readonly fees: OrderFee;
  readonly id?: number;
  readonly taxDetails?: readonly LineItemPricingTaxDetail[];
}

/** Full representation of an order. */
export interface Order {
  readonly orderId: string;
  readonly currency: string;
  readonly createdAt: string;
  readonly pricing: OrderPricing;
  readonly billTo: BillTo;
  readonly payments: readonly Payment[];
  readonly items: readonly LineItem[];
  readonly parentOrderId?: string;
}

/** Condensed line item of an order summary. */
export interface LineItemSummary {
  readonly label: string;
}

/** Condensed pricing of an order summary. */
export interface OrderSummaryPricing {
  readonly total: string;
}

/** Condensed representation of an order used by the list operation. */
export interface OrderSummary {
  readonly orderId: string;
  readonly currency: string;
  readonly createdAt: string;
  readonly pricing: OrderSummaryPricing;
  readonly items: readonly LineItemSummary[];
  readonly parentOrderId?: string;
}

/** Pagination links of a list response. */
export interface Pagination {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly previous?: string;
  readonly total?: number;
}

/** Envelope returned by `GET /v1/orders`. */
export interface OrderList {
  readonly orders: readonly OrderSummary[];
  readonly pagination: Pagination;
}

/** Headers understood by every operation. */
export interface ShopperHeaders {
  /** Shopper ID to be operated on, if different from the JWT. */
  shopperId?: string;
  /** Unique identifier of the market the request happens in (default `en-US`). */
  marketId?: string;
}

/** Parameters accepted by {@link OrchidClient.listOrders}. */
export interface ListOrdersParams extends ShopperHeaders {
  /** Start of the time-frame range, inclusive. */
  periodStart?: string;
  /** End of the time-frame range, inclusive. */
  periodEnd?: string;
  /** Domain name used to filter the results. */
  domain?: string;
  /** Product group id used to filter the results. */
  productGroupId?: number;
  /** Payment profile id used to filter the results. */
  paymentProfileId?: number;
  /** Parent order id used to filter the results. */
  parentOrderId?: string;
  /** Number of results to skip for pagination (default 0). */
  offset?: number;
  /** Maximum number of items to return, 1-10000 (default 25). */
  limit?: number;
  /** Sort property; a `-` prefix indicates descending order (default `-createdAt`). */
  sort?: OrderSort;
}

/** Parameters accepted by {@link OrchidClient.getOrder}. */
export interface GetOrderParams extends ShopperHeaders {}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SHOPPER_HEADER = "X-Shopper-Id";
const MARKET_HEADER = "X-Market-Id";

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

function shopperHeaders(params: ShopperHeaders): Record<string, string> {
  const headers: Record<string, string> = {};
  if (params.shopperId !== undefined && params.shopperId !== "") {
    headers[SHOPPER_HEADER] = params.shopperId;
  }
  if (params.marketId !== undefined && params.marketId !== "") {
    headers[MARKET_HEADER] = params.marketId;
  }
  return headers;
}

/**
 * Typed client for the GoDaddy Orders API.
 *
 * @example
 * const client = new OrchidClient();
 * const page = await client.listOrders({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /v1/orders` — retrieve a list of orders for the authenticated shopper. */
  async listOrders(params: ListOrdersParams = {}, options: RequestOptions = {}): Promise<OrderList> {
    return this.request<OrderList>(
      "GET",
      "/v1/orders",
      {
        periodStart: params.periodStart,
        periodEnd: params.periodEnd,
        domain: params.domain,
        productGroupId: params.productGroupId,
        paymentProfileId: params.paymentProfileId,
        parentOrderId: params.parentOrderId,
        offset: params.offset,
        limit: params.limit,
        sort: params.sort,
      },
      shopperHeaders(params),
      options
    );
  }

  /** `GET /v1/orders/{orderId}` — retrieve details for a single order. */
  async getOrder(
    orderId: string,
    params: GetOrderParams = {},
    options: RequestOptions = {}
  ): Promise<Order> {
    if (orderId === "") {
      throw new Error("orderId must not be empty");
    }
    const path = `/v1/orders/${encodeURIComponent(orderId)}`;
    return this.request<Order>("GET", path, {}, shopperHeaders(params), options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
