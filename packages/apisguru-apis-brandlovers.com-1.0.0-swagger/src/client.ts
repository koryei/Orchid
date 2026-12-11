import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathValue,
  assertSafeQueryParam,
  parseBaseUrl,
  sanitizeJson,
} from "./security";

/**
 * Zero-dependency TypeScript SDK for the BrandLovers Marketplace API V1
 * (`apisguru-apis-brandlovers.com-1.0.0-swagger`).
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
  { method: "GET", path: "/order/{orderId}", operationId: "getOrder" },
  { method: "POST", path: "/order/{orderId}/shipment/cancel", operationId: "cancelShipment" },
  { method: "POST", path: "/order/{orderId}/shipment/delivered", operationId: "confirmShipmentDelivered" },
  { method: "POST", path: "/order/{orderId}/shipment/exchange", operationId: "confirmShipmentExchange" },
  { method: "POST", path: "/order/{orderId}/shipment/return", operationId: "confirmShipmentReturn" },
  { method: "POST", path: "/order/{orderId}/shipment/sent", operationId: "markShipmentSent" },
  { method: "GET", path: "/orders", operationId: "listOrders" },
  { method: "GET", path: "/orders/shipments/delivered", operationId: "listDeliveredShipments" },
  { method: "POST", path: "/orders/shipments/delivered", operationId: "bulkUpdateDeliveredShipments" },
  { method: "GET", path: "/orders/shipments/shipped", operationId: "listShippedShipments" },
  { method: "POST", path: "/orders/shipments/shipped", operationId: "bulkUpdateShippedShipments" },
  { method: "GET", path: "/orders/status/approved", operationId: "listApprovedOrders" },
  { method: "GET", path: "/orders/status/canceled", operationId: "listCanceledOrders" },
  { method: "GET", path: "/orders/status/delivered", operationId: "listDeliveredOrders" },
  { method: "GET", path: "/orders/status/new", operationId: "listNewOrders" },
  { method: "GET", path: "/orders/status/partiallyDelivered", operationId: "listPartiallyDeliveredOrders" },
  { method: "GET", path: "/orders/status/partiallySent", operationId: "listPartiallySentOrders" },
  { method: "GET", path: "/orders/status/sent", operationId: "listSentOrders" },
  { method: "POST", path: "/product", operationId: "createProduct" },
  { method: "GET", path: "/product/{skuSellerId}", operationId: "getProduct" },
  { method: "PUT", path: "/product/{skuSellerId}", operationId: "updateProduct" },
  { method: "PUT", path: "/product/{skuSellerId}/prices", operationId: "updateProductPrices" },
  { method: "PUT", path: "/product/{skuSellerId}/status", operationId: "updateProductStatus" },
  { method: "PUT", path: "/product/{skuSellerId}/stock", operationId: "updateProductStock" },
  { method: "GET", path: "/products", operationId: "listProducts" },
  { method: "POST", path: "/products", operationId: "createProducts" },
  { method: "PUT", path: "/products/prices", operationId: "bulkUpdateProductPrices" },
  { method: "GET", path: "/products/status", operationId: "listProductStatuses" },
  { method: "PUT", path: "/products/status", operationId: "bulkUpdateProductStatus" },
  { method: "GET", path: "/products/status/selling", operationId: "listSellingProducts" },
  { method: "PUT", path: "/products/stocks", operationId: "bulkUpdateProductStocks" },
  { method: "POST", path: "/ticket", operationId: "createTicket" },
  { method: "POST", path: "/ticket/{ticketId}/message", operationId: "addTicketMessage" },
  { method: "GET", path: "/ticket/{ticketId}/messages", operationId: "listTicketMessages" },
  { method: "PUT", path: "/ticket/{ticketId}/status", operationId: "updateTicketStatus" },
  { method: "GET", path: "/tickets", operationId: "listTickets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link BrandLoversClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Authorization token sent in the `authorization` header. */
  authorization?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  authorization?: string;
}

/** Pagination parameters shared by every list endpoint. */
export interface PageParams {
  offset?: number;
  limit?: number;
}

/** Shipment listing filters shared by the delivered/shipped endpoints. */
export interface ShipmentQuery extends PageParams {
  status?: string;
}

/** Product status filter accepted by `GET /orders/shipments/shipped`. */
export type ProductStatusFilter = "NEW" | "APPROVED" | "DECLINED" | "PENDING";

/** Ticket status filter accepted by `GET /tickets`. */
export type TicketStatusFilter = "OPEN" | "REOPENED" | "CLOSED";

/** Shipped shipment query with the enum status filter. */
export interface ShippedShipmentQuery extends PageParams {
  status?: ProductStatusFilter;
}

/** Ticket listing query. */
export interface TicketQuery extends PageParams {
  status?: TicketStatusFilter;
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

// --------------------------------------------------------------------------
// Domain models (mirroring the `components.schemas` of the OpenAPI document)
// --------------------------------------------------------------------------

export interface Address {
  address: string;
  number: string;
  complement: string;
  neighbourhood: string;
  city: string;
  state: string;
  countryId: string;
  zipCode: string;
  recipientName?: string;
  reference?: string;
}

export interface Phone {
  number: string;
  type: string;
}

export interface Customer {
  id: string;
  name: string;
  documentNumber: string;
  type: string;
  phones: Phone[];
  email?: string;
}

export interface CustomerReference {
  name?: string;
  phoneNumber?: string;
}

export interface Courier {
  name: string;
  taxID?: string;
}

export interface Dimensions {
  weight: number;
  length: number;
  width: number;
  height: number;
}

export interface ErrorInfo {
  type: string;
  message: string;
  skuSellerId?: string;
}

export interface Freight {
  defaultAmount: number;
  chargedAmount: number;
  transitTime: number;
  crossDockingTime: number;
  additionalInfo: string;
  ETA?: string;
  scheduledPeriod?: string;
  type?: string;
}

export interface GiftCard {
  from: string;
  to: string;
  message: string;
}

export interface GiftWrap {
  available: boolean;
  value: number;
  messageSupport?: boolean;
}

export interface Image {
  type: string;
  main: boolean;
  url: string;
}

export interface Invoice {
  number: string;
  serie: string;
  accessKey: string;
  cnpj?: string;
  issuedAt?: string;
  linkDanfe?: string;
  linkXml?: string;
}

export interface Metadata {
  key: string;
  value: string;
}

export interface Promotion {
  id: string;
  amount?: number;
  name?: string;
  type?: string;
}

export interface OrderItemReference {
  skuSellerId: string;
  quantity: number;
}

export interface OrderGiftWrap {
  available: boolean;
  value: number;
  giftCard?: GiftCard;
  messageSupport?: boolean;
}

export interface OrderItem {
  id: string;
  skuSellerId: string;
  name: string;
  freight: Freight;
  salePrice: number;
  sent: boolean;
  giftWrap?: OrderGiftWrap;
  promotions?: Promotion[];
}

export interface Seller {
  id?: string;
  name?: string;
}

export interface Shippment {
  items: OrderItemReference[];
  status: string;
  occurredAt: string;
  sellerShipmentId: string;
  invoice: Invoice;
  courier: Courier;
  cte?: string;
  description?: string;
  id?: string;
  number?: string;
  trackingUrl?: string;
}

export interface Order {
  orderId: string;
  orderMarketplaceId: string;
  createdAt: string;
  updatedAt: string;
  status: string;
  totalAmount: number;
  totalItemsAmount: number;
  totalShippingAmount: number;
  totalDiscountAmount: number;
  freight: Freight;
  customer: Customer;
  billingAddress: Address;
  items: OrderItem[];
  shippingAddress: Address;
  shipments: Shippment[];
  approvedAt?: string;
  seller?: Seller;
}

export interface OrderShippment {
  courier?: Courier;
  cte?: string;
  invoice?: Invoice;
  items?: OrderItemReference[];
  number?: string;
  occurredAt?: string;
  order?: string;
  sellerShipmentId?: string;
  status?: string;
  trackingUrl?: string;
}

export interface OrderShippmentStatus {
  errors?: ErrorInfo[];
  items?: OrderItemReference[];
  shipmentId?: string;
  status?: string;
  trackingUrl?: string;
}

export interface OrdersShipments {
  shipments?: OrderShippment[];
}

export interface GetOrders {
  orders: Order[];
  metadata: Metadata[];
}

export interface GetOrdersShipments {
  metadata?: Metadata[];
  shipments?: OrderShippmentStatus[];
}

export interface ProductAttribute {
  name: string;
  value: string;
}

export interface ProductPrice {
  default: number;
  offer: number;
}

export interface ProductReference {
  id: string;
  href: string;
}

export interface ProductSiteReference {
  url: string;
  skuSellerId: string;
}

export interface SellerItemStatus {
  active: boolean;
}

export interface ControlledStock {
  quantity: number;
  crossDockingTime?: number;
  reserved?: number;
}

export interface Stock {
  quantity: number;
  crossDockingTime?: number;
}

export interface SellerItem {
  skuSellerId: string;
  title: string;
  brand: string;
  status: SellerItemStatus[];
  prices: ProductPrice[];
  stocks: ControlledStock[];
  attributes: ProductAttribute[];
  product: ProductReference;
  images: Image[];
  dimensions: Dimensions;
  gtin?: string[];
  giftWrap?: GiftWrap;
  urls?: ProductSiteReference[];
}

export interface Product {
  skuSellerId: string;
  title: string;
  description: string;
  brand: string;
  price: ProductPrice;
  categories: string[];
  stock: number;
  images: string[];
  attributes: ProductAttribute[];
  dimensions?: Dimensions;
  giftWrap?: GiftWrap;
  gtin?: string[];
  productGroupId?: string;
  productId?: string;
  videos?: string[];
}

export interface ProductUpdate {
  skuSellerId: string;
  attributes?: ProductAttribute[];
  brand?: string;
  categories?: string[];
  description?: string;
  dimensions?: Dimensions;
  giftWrap?: GiftWrap;
  gtin?: string[];
  images?: string[];
  price?: ProductPrice;
  productGroupId?: string;
  productId?: string;
  stock?: number;
  title?: string;
  videos?: string[];
}

export interface GetProduct {
  skuSellerId: string;
  title: string;
  description: string;
  brand: string;
  price: ProductPrice;
  categories: string[];
  attributes: ProductAttribute[];
  stock: number;
  images: string[];
  status: string;
  dimensions?: Dimensions;
  errors?: ErrorInfo[];
  giftWrap?: GiftWrap;
  gtin?: string[];
  productGroupId?: string;
  videos?: string[];
}

export interface GetProductsResponse {
  metadata?: Metadata[];
  skus?: GetProduct[];
}

export interface GetSellerProductStatus {
  skuSellerId: string;
  status: string;
  price: ProductPrice;
  stock: number;
  errors?: ErrorInfo[];
}

export interface GetSellerProductsStatus {
  metadata?: Metadata[];
  skus?: GetSellerProductStatus[];
}

export interface GetProductsStatusSelling {
  sellerItems: SellerItem[];
  metadata: Metadata[];
}

export interface ProductStatusUpdate {
  skuSellerId: string;
  active: boolean;
}

export interface ProductStock {
  skuSellerId: string;
  stocks: Stock[];
}

export interface SellerItemPrices {
  skuSellerId: string;
  price: ProductPrice;
}

export interface TicketMessage {
  createdAt: string;
  id: string;
  body: string;
  visibility: string;
}

export interface NewTicketMessage {
  visibility: string;
  body: string;
}

export interface NewTicket {
  orderId: string;
  from: string;
  body: string;
  type: string;
  customer?: CustomerReference;
  description?: string;
  message?: NewTicketMessage;
}

export interface Ticket {
  closedAt?: string;
  createdAt?: string;
  customer?: CustomerReference;
  description?: string;
  metadata?: Metadata[];
  priority?: string;
  sla?: string;
  status?: string;
  subject?: string;
  ticketId?: string;
  type?: string;
  updatedAt?: string;
}

export interface TicketStatus {
  ticketStatus: string;
}

export interface GetTickets {
  metadata?: Metadata[];
  tickets?: Ticket[];
}

export interface GetTicketMessages {
  metadata: Metadata[];
  messages?: TicketMessage[];
}

export interface NewTrackingRefund {
  items: OrderItemReference[];
  info: string;
  courier?: Courier;
  cte?: string;
  number?: string;
  occurredAt?: string;
  sellerShipmentId?: string;
  tranckingUrl?: string;
}

export interface Newshipmentstatus {
  items: string[];
  occurredAt: string;
  sellerShipmentId: string;
  courier: Courier;
  invoice: Invoice;
  cte?: string;
  number?: string;
  trackingUrl?: string;
}

// --------------------------------------------------------------------------
// Runtime helpers
// --------------------------------------------------------------------------

const DEFAULT_BASE_URL = "https://api.brandlovers.com/marketplace/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Per-request parameters accepted by the internal `call` dispatcher. */
interface CallOptions extends RequestOptions {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/**
 * Typed client for the BrandLovers Marketplace API.
 *
 * Path parameters, query values, headers and JSON bodies are hardened before
 * they reach the network: traversal sequences, prototype pollution keys, CRLF
 * injection and oversized payloads are refused.
 *
 * @example
 * const client = new BrandLoversClient({ authorization: process.env.BRANDLOVERS_TOKEN });
 * const orders = await client.listOrders({ limit: 10 });
 */
export class BrandLoversClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization = options.authorization;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Record<string, PathValue>,
    query?: Record<string, QueryValue>
  ): URL {
    let resolved = path;
    for (const [key, value] of Object.entries(pathParams ?? {})) {
      const raw = String(value);
      assertSafePathValue(key, raw);
      resolved = resolved.split(`{${key}}`).join(encodeURIComponent(raw));
    }
    if (/\{[^}]+\}/.test(resolved)) {
      throw new Error(`Missing path parameter for ${path}`);
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = parseBaseUrl(base);
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQueryParam(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  private async call<T>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const authorization = options.authorization ?? this.authorization;
    const body = options.body === undefined ? undefined : sanitizeJson(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (authorization !== undefined) {
          headers.set("authorization", assertSafeHeaderValue(authorization));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
        if (options.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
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

  // ------------------------------------------------------------------------
  // Orders
  // ------------------------------------------------------------------------

  /** `GET /order/{orderId}` */
  getOrder(orderId: string, options: RequestOptions = {}): Promise<Order> {
    return this.call<Order>("GET", "/order/{orderId}", { ...options, pathParams: { orderId } });
  }

  /** `POST /order/{orderId}/shipment/cancel` */
  cancelShipment(orderId: string, body: NewTrackingRefund, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/order/{orderId}/shipment/cancel", {
      ...options,
      pathParams: { orderId },
      body,
    });
  }

  /** `POST /order/{orderId}/shipment/delivered` */
  confirmShipmentDelivered(orderId: string, body: Newshipmentstatus, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/order/{orderId}/shipment/delivered", {
      ...options,
      pathParams: { orderId },
      body,
    });
  }

  /** `POST /order/{orderId}/shipment/exchange` */
  confirmShipmentExchange(orderId: string, body: NewTrackingRefund, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/order/{orderId}/shipment/exchange", {
      ...options,
      pathParams: { orderId },
      body,
    });
  }

  /** `POST /order/{orderId}/shipment/return` */
  confirmShipmentReturn(orderId: string, body: NewTrackingRefund, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/order/{orderId}/shipment/return", {
      ...options,
      pathParams: { orderId },
      body,
    });
  }

  /** `POST /order/{orderId}/shipment/sent` */
  markShipmentSent(orderId: string, body: Newshipmentstatus, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/order/{orderId}/shipment/sent", {
      ...options,
      pathParams: { orderId },
      body,
    });
  }

  /** `GET /orders` */
  listOrders(params: PageParams = {}, options: RequestOptions = {}): Promise<GetOrders> {
    return this.call<GetOrders>("GET", "/orders", { ...options, query: { ...params } });
  }

  /** `GET /orders/shipments/delivered` */
  listDeliveredShipments(params: ShipmentQuery = {}, options: RequestOptions = {}): Promise<GetOrdersShipments> {
    return this.call<GetOrdersShipments>("GET", "/orders/shipments/delivered", { ...options, query: { ...params } });
  }

  /** `POST /orders/shipments/delivered` */
  bulkUpdateDeliveredShipments(body: OrdersShipments, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/orders/shipments/delivered", { ...options, body });
  }

  /** `GET /orders/shipments/shipped` */
  listShippedShipments(params: ShippedShipmentQuery = {}, options: RequestOptions = {}): Promise<GetOrdersShipments> {
    return this.call<GetOrdersShipments>("GET", "/orders/shipments/shipped", { ...options, query: { ...params } });
  }

  /** `POST /orders/shipments/shipped` */
  bulkUpdateShippedShipments(body: OrdersShipments, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/orders/shipments/shipped", { ...options, body });
  }

  /** `GET /orders/status/approved` */
  listApprovedOrders(params: PageParams = {}, options: RequestOptions = {}): Promise<GetOrders> {
    return this.call<GetOrders>("GET", "/orders/status/approved", { ...options, query: { ...params } });
  }

  /** `GET /orders/status/canceled` */
  listCanceledOrders(params: PageParams = {}, options: RequestOptions = {}): Promise<GetOrders> {
    return this.call<GetOrders>("GET", "/orders/status/canceled", { ...options, query: { ...params } });
  }

  /** `GET /orders/status/delivered` */
  listDeliveredOrders(params: PageParams = {}, options: RequestOptions = {}): Promise<GetOrders> {
    return this.call<GetOrders>("GET", "/orders/status/delivered", { ...options, query: { ...params } });
  }

  /** `GET /orders/status/new` */
  listNewOrders(params: PageParams = {}, options: RequestOptions = {}): Promise<GetOrders> {
    return this.call<GetOrders>("GET", "/orders/status/new", { ...options, query: { ...params } });
  }

  /** `GET /orders/status/partiallyDelivered` */
  listPartiallyDeliveredOrders(params: PageParams = {}, options: RequestOptions = {}): Promise<GetOrders> {
    return this.call<GetOrders>("GET", "/orders/status/partiallyDelivered", { ...options, query: { ...params } });
  }

  /** `GET /orders/status/partiallySent` */
  listPartiallySentOrders(params: PageParams = {}, options: RequestOptions = {}): Promise<GetOrders> {
    return this.call<GetOrders>("GET", "/orders/status/partiallySent", { ...options, query: { ...params } });
  }

  /** `GET /orders/status/sent` */
  listSentOrders(params: PageParams = {}, options: RequestOptions = {}): Promise<GetOrders> {
    return this.call<GetOrders>("GET", "/orders/status/sent", { ...options, query: { ...params } });
  }

  // ------------------------------------------------------------------------
  // Products
  // ------------------------------------------------------------------------

  /** `POST /product` */
  createProduct(body: Product, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/product", { ...options, body });
  }

  /** `GET /product/{skuSellerId}` */
  getProduct(skuSellerId: string, options: RequestOptions = {}): Promise<GetProduct> {
    return this.call<GetProduct>("GET", "/product/{skuSellerId}", { ...options, pathParams: { skuSellerId } });
  }

  /** `PUT /product/{skuSellerId}` */
  updateProduct(skuSellerId: string, body: ProductUpdate, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/product/{skuSellerId}", { ...options, pathParams: { skuSellerId }, body });
  }

  /** `PUT /product/{skuSellerId}/prices` */
  updateProductPrices(skuSellerId: string, body: ProductPrice, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/product/{skuSellerId}/prices", {
      ...options,
      pathParams: { skuSellerId },
      body,
    });
  }

  /** `PUT /product/{skuSellerId}/status` */
  updateProductStatus(skuSellerId: string, body: SellerItemStatus, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/product/{skuSellerId}/status", {
      ...options,
      pathParams: { skuSellerId },
      body,
    });
  }

  /** `PUT /product/{skuSellerId}/stock` */
  updateProductStock(skuSellerId: string, body: Stock, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/product/{skuSellerId}/stock", {
      ...options,
      pathParams: { skuSellerId },
      body,
    });
  }

  /** `GET /products` */
  listProducts(params: PageParams = {}, options: RequestOptions = {}): Promise<GetProductsResponse> {
    return this.call<GetProductsResponse>("GET", "/products", { ...options, query: { ...params } });
  }

  /** `POST /products` */
  createProducts(body: Product[], options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/products", { ...options, body });
  }

  /** `PUT /products/prices` */
  bulkUpdateProductPrices(body: SellerItemPrices[], options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/products/prices", { ...options, body });
  }

  /** `GET /products/status` */
  listProductStatuses(params: PageParams = {}, options: RequestOptions = {}): Promise<GetSellerProductsStatus> {
    return this.call<GetSellerProductsStatus>("GET", "/products/status", { ...options, query: { ...params } });
  }

  /** `PUT /products/status` */
  bulkUpdateProductStatus(body: ProductStatusUpdate[], options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/products/status", { ...options, body });
  }

  /** `GET /products/status/selling` */
  listSellingProducts(params: PageParams = {}, options: RequestOptions = {}): Promise<GetProductsStatusSelling> {
    return this.call<GetProductsStatusSelling>("GET", "/products/status/selling", {
      ...options,
      query: { ...params },
    });
  }

  /** `PUT /products/stocks` */
  bulkUpdateProductStocks(body: ProductStock[], options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/products/stocks", { ...options, body });
  }

  // ------------------------------------------------------------------------
  // Tickets
  // ------------------------------------------------------------------------

  /** `POST /ticket` */
  createTicket(body: NewTicket, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/ticket", { ...options, body });
  }

  /** `POST /ticket/{ticketId}/message` */
  addTicketMessage(ticketId: string, body: NewTicketMessage, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/ticket/{ticketId}/message", { ...options, pathParams: { ticketId }, body });
  }

  /** `GET /ticket/{ticketId}/messages` */
  listTicketMessages(
    ticketId: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<GetTicketMessages> {
    return this.call<GetTicketMessages>("GET", "/ticket/{ticketId}/messages", {
      ...options,
      pathParams: { ticketId },
      query: { ...params },
    });
  }

  /** `PUT /ticket/{ticketId}/status` */
  updateTicketStatus(ticketId: string, body: TicketStatus, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/ticket/{ticketId}/status", { ...options, pathParams: { ticketId }, body });
  }

  /** `GET /tickets` */
  listTickets(params: TicketQuery = {}, options: RequestOptions = {}): Promise<GetTickets> {
    return this.call<GetTickets>("GET", "/tickets", { ...options, query: { ...params } });
  }
}

/** Convenience factory mirroring `new BrandLoversClient(options)`. */
export function createClient(options: ClientOptions = {}): BrandLoversClient {
  return new BrandLoversClient(options);
}
