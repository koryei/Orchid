/**
 * Zero-dependency TypeScript SDK for the Jirafe Events API
 * (`apisguru-apis-jirafe.com-2.0.0-swagger`).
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
  { method: "POST", path: "/{siteId}/batch", operationId: "postBatch" },
  { method: "POST", path: "/{siteId}/cart", operationId: "postCart" },
  { method: "POST", path: "/{siteId}/category", operationId: "postCategory" },
  { method: "POST", path: "/{siteId}/customer", operationId: "postCustomer" },
  { method: "POST", path: "/{siteId}/order", operationId: "postOrderCancelled" },
  { method: "POST", path: "/{siteId}/product", operationId: "postProduct" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A named product attribute. */
export interface Attribute {
  readonly id: string;
  readonly name: string;
  readonly value: string;
}

/** Base product descriptor embedded in products and cart items. */
export interface BaseProduct {
  readonly code?: string;
  readonly id?: string;
  readonly name?: string;
}

/** Catalog descriptor attached to a product. */
export interface Catalog {
  readonly id: string;
  readonly name?: string;
  readonly version_id?: string;
}

/** Product category. */
export interface Category {
  readonly id: string;
  readonly name: string;
}

/** Parent category reference. */
export interface ParentCategory {
  readonly id: string;
}

/** Storefront URL pair. */
export interface Url {
  readonly admin?: string;
  readonly store?: string;
}

/** Vendor descriptor. */
export interface Vendor {
  readonly id?: string;
  readonly name?: string;
}

/** Visit/session identifiers attached to a cart. */
export interface Visit {
  readonly visit_id: string;
  readonly visitor_id: string;
  readonly pageview_id: string;
  readonly last_pageview_id: string;
}

/** Customer event payload. */
export interface Customer {
  readonly id: string;
  readonly create_date: string;
  readonly change_date: string;
  readonly active_flag?: boolean;
  readonly company?: string;
  readonly cookies?: Record<string, unknown>;
  readonly department?: string;
  readonly email?: string;
  readonly first_name?: string;
  readonly last_name?: string;
  readonly marketing_opt_in?: boolean;
  readonly name?: string;
  readonly phone?: string;
  readonly position?: string;
}

/** Employee event payload. */
export interface Employee {
  readonly id?: string;
  readonly name?: string;
}

/** Image descriptor. */
export interface Image {
  readonly id?: string;
  readonly url?: string;
}

/** Product event payload. */
export interface Product {
  readonly id: string;
  readonly is_order: boolean;
  readonly is_sku: boolean;
  readonly code: string;
  readonly create_date: string;
  readonly change_date: string;
  readonly ancestors?: readonly string[];
  readonly attributes?: readonly Attribute[];
  readonly base_product?: BaseProduct;
  readonly brand?: string;
  readonly catalog?: Catalog;
  readonly categories?: readonly Category[];
  readonly images?: readonly Image[];
  readonly name?: string;
  readonly rating?: number;
  readonly urls?: Url;
  readonly vendors?: readonly Vendor[];
}

/** Line item of a cart event. */
export interface CartItem {
  readonly id: string;
  readonly create_date: string;
  readonly change_date: string;
  readonly cart_item_number: string;
  readonly quantity: number;
  readonly price: number;
  readonly discount_price: number;
  readonly product: Product;
}

/** Cart event payload. */
export interface Cart {
  readonly id: string;
  readonly create_date: string;
  readonly change_date: string;
  readonly subtotal: number;
  readonly total: number;
  readonly total_tax: number;
  readonly total_shipping: number;
  readonly total_payment_cost: number;
  readonly total_discounts: number;
  readonly currency: string;
  readonly customer: Customer;
  readonly items: readonly CartItem[];
  readonly cart_id?: string;
  readonly cookies?: Record<string, unknown>;
  readonly previous_items?: readonly CartItem[];
  readonly visit?: Visit;
}

/** Line item of an order event. */
export interface OrderItem {
  readonly id: string;
  readonly create_date: string;
  readonly change_date: string;
  readonly order_item_number: string;
  readonly quantity: number;
  readonly status: "accepted" | "cancelled";
  readonly price: number;
  readonly discount_price: number;
  readonly product: Product;
}

/** Order event payload. */
export interface Order {
  readonly order_number: string;
  readonly customer: Customer;
  readonly order_date: string;
  readonly create_date: string;
  readonly change_date: string;
  readonly status: "accepted";
  readonly subtotal: number;
  readonly total: number;
  readonly total_tax: number;
  readonly total_shipping: number;
  readonly total_payment_cost: number;
  readonly total_discounts: number;
  readonly currency: string;
  readonly items: readonly OrderItem[];
  readonly cart_id?: string;
  readonly previous_items?: readonly OrderItem[];
}

/** Order cancellation event payload. */
export interface OrderCancelled {
  readonly order_number: string;
  readonly cancel_date: string;
  readonly status: "cancelled";
}

/** Batch event payload grouping several event streams. */
export interface Batch {
  readonly cart?: readonly Cart[];
  readonly category?: readonly Category[];
  readonly customer?: readonly Customer[];
  readonly employee?: readonly Employee[];
  readonly order?: readonly Order[];
  readonly product?: readonly Product[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://event.jirafe.com/v2";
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
 * Typed client for the Jirafe Events API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.JIRAFE_TOKEN });
 * await client.postCategory("site-1", { id: "c1", name: "Shoes" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `POST /{siteId}/batch` — send a batch of events for the given site. */
  async postBatch(siteId: string, body: Batch, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/{siteId}/batch", { siteId }, body, options);
  }

  /** `POST /{siteId}/cart` — send a cart event for the given site. */
  async postCart(siteId: string, body: Cart, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/{siteId}/cart", { siteId }, body, options);
  }

  /** `POST /{siteId}/category` — send a category event for the given site. */
  async postCategory(siteId: string, body: Category, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/{siteId}/category", { siteId }, body, options);
  }

  /** `POST /{siteId}/customer` — send a customer event for the given site. */
  async postCustomer(siteId: string, body: Customer, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/{siteId}/customer", { siteId }, body, options);
  }

  /** `POST /{siteId}/order` — send an order cancellation for the given site. */
  async postOrderCancelled(
    siteId: string,
    body: OrderCancelled,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", "/{siteId}/order", { siteId }, body, options);
  }

  /** `POST /{siteId}/product` — send a product event for the given site. */
  async postProduct(siteId: string, body: Product, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/{siteId}/product", { siteId }, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    let resolved = path;
    for (const [key, value] of Object.entries(pathParams)) {
      if (value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      resolved = resolved.split(`{${key}}`).join(encodeURIComponent(value));
    }
    const url = this.buildUrl(resolved);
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
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${resolved}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${resolved}`);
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
