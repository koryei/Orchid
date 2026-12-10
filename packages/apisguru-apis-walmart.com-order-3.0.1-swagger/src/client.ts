/**
 * Zero-dependency TypeScript SDK for the Walmart Marketplace Orders API
 * (`apisguru-apis-walmart.com-order-3.0.1-swagger`).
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
  { method: "GET", path: "/v3/orders", operationId: "getAllOrders" },
  { method: "GET", path: "/v3/orders/released", operationId: "getReleasedOrders" },
  { method: "GET", path: "/v3/orders/released{nextCursor}", operationId: "getNextCursorReleasedOrders" },
  { method: "GET", path: "/v3/orders/{purchaseOrderId}", operationId: "getOrderByPurchaseOrderId" },
  { method: "POST", path: "/v3/orders/{purchaseOrderId}/acknowledge", operationId: "acknowledgeOrders" },
  { method: "POST", path: "/v3/orders/{purchaseOrderId}/cancel", operationId: "cancelOrder" },
  { method: "POST", path: "/v3/orders/{purchaseOrderId}/refund", operationId: "refundOrder" },
  { method: "POST", path: "/v3/orders/{purchaseOrderId}/shipping", operationId: "shippingOrder" },
  { method: "GET", path: "/v3/orders{nextCursor}", operationId: "getAllOrdersNext" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Decoded response payload: parsed JSON object, raw text, or empty body. */
export type ApiResponse = Record<string, unknown> | string | undefined;

/** Query/header filters accepted by `GET /v3/orders`. */
export interface OrdersQuery {
  shipNode?: string;
  sku?: string;
  customerOrderId?: string;
  purchaseOrderId?: string;
  status?: string;
  createdStartDate?: string;
  createdEndDate?: string;
  fromExpectedShipDate?: string;
  toExpectedShipDate?: string;
  limit?: number;
}

/** Query parameters accepted by `GET /v3/orders/released`. */
export interface ReleasedOrdersQuery {
  shipNode?: string;
  createdStartDate: string;
  limit?: number;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
  shipNode?: string;
  /** Raw request body (the OpenAPI request body is a string document). */
  body?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** `WM_CONSUMER.ID` header value. */
  consumerId?: string;
  /** `WM_SEC.AUTH_SIGNATURE` header value. */
  authSignature?: string;
  /** `WM_SEC.TIMESTAMP` header value (epoch timestamp). */
  timestamp?: string;
  /** `WM_CONSUMER.CHANNEL.TYPE` header value. */
  channelType?: string;
  /** `WM_SVC.NAME` header value. */
  serviceName?: string;
  /** `WM_QOS.CORRELATION_ID` header value. */
  correlationId?: string;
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

const DEFAULT_BASE_URL = "https://developer.walmart.com/orderProxy/order-api-doc-app/rest";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : encodeURIComponent(value);
  });
}

function parseBody(text: string, ok: boolean): ApiResponse {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return text;
  } catch {
    if (ok) {
      return text;
    }
    return text;
  }
}

function toQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Walmart Marketplace Orders API.
 *
 * @example
 * const client = new OrchidClient({ consumerId: "id", authSignature: "sig" });
 * const orders = await client.getAllOrders({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly consumerId: string;
  private readonly authSignature: string;
  private readonly timestamp: string;
  private readonly channelType: string;
  private readonly serviceName: string;
  private readonly correlationId: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.consumerId = options.consumerId ?? "";
    this.authSignature = options.authSignature ?? "";
    this.timestamp = options.timestamp ?? "";
    this.channelType = options.channelType ?? "SWAGGER_CHANNEL_TYPE";
    this.serviceName = options.serviceName ?? "Walmart Marketplace";
    this.correlationId = options.correlationId ?? "123456abcdef";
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

  /** `GET /v3/orders` — list orders matching the filter criteria. */
  getAllOrders(query: OrdersQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    const { shipNode, ...rest } = query;
    return this.request("GET", "/v3/orders", toQuery({ ...rest, shipNode: shipNode ?? options.shipNode }), options);
  }

  /** `GET /v3/orders/released` — list released orders ready for fulfilment. */
  getReleasedOrders(query: ReleasedOrdersQuery, options: RequestOptions = {}): Promise<ApiResponse> {
    const { shipNode, ...rest } = query;
    return this.request(
      "GET",
      "/v3/orders/released",
      toQuery({ ...rest, shipNode: shipNode ?? options.shipNode }),
      options
    );
  }

  /** `GET /v3/orders/released{nextCursor}` — next page of released orders. */
  getNextCursorReleasedOrders(nextCursor: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request(
      "GET",
      fillPath("/v3/orders/released{nextCursor}", { nextCursor }),
      {},
      options
    );
  }

  /** `GET /v3/orders/{purchaseOrderId}` — details of a single order. */
  getOrderByPurchaseOrderId(
    purchaseOrderId: string,
    query: { shipNode?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return this.request(
      "GET",
      fillPath("/v3/orders/{purchaseOrderId}", { purchaseOrderId }),
      toQuery({ shipNode: query.shipNode ?? options.shipNode }),
      options
    );
  }

  /** `POST /v3/orders/{purchaseOrderId}/acknowledge` — acknowledge an order. */
  acknowledgeOrders(purchaseOrderId: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.write(purchaseOrderId, "acknowledge", options);
  }

  /** `POST /v3/orders/{purchaseOrderId}/cancel` — cancel order lines. */
  cancelOrder(purchaseOrderId: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.write(purchaseOrderId, "cancel", options);
  }

  /** `POST /v3/orders/{purchaseOrderId}/refund` — refund shipped order lines. */
  refundOrder(purchaseOrderId: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.write(purchaseOrderId, "refund", options);
  }

  /** `POST /v3/orders/{purchaseOrderId}/shipping` — mark order lines shipped. */
  shippingOrder(purchaseOrderId: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.write(purchaseOrderId, "shipping", options);
  }

  /** `GET /v3/orders{nextCursor}` — next page of all orders. */
  getAllOrdersNext(nextCursor: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request("GET", fillPath("/v3/orders{nextCursor}", { nextCursor }), {}, options);
  }

  private write(purchaseOrderId: string, action: string, options: RequestOptions): Promise<ApiResponse> {
    return this.request(
      "POST",
      fillPath(`/v3/orders/{purchaseOrderId}/${action}`, { purchaseOrderId }),
      toQuery({ shipNode: options.shipNode }),
      options
    );
  }

  private request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<ApiResponse> {
    const url = this.buildUrl(path, query);
    return this.send(method, path, url, options);
  }

  private async send(
    method: string,
    path: string,
    url: URL,
    options: RequestOptions
  ): Promise<ApiResponse> {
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
        headers.set("WM_CONSUMER.CHANNEL.TYPE", sanitizeHeaderValue(this.channelType));
        headers.set("WM_SVC.NAME", sanitizeHeaderValue(this.serviceName));
        headers.set("WM_QOS.CORRELATION_ID", sanitizeHeaderValue(this.correlationId));
        if (this.consumerId) {
          headers.set("WM_CONSUMER.ID", sanitizeHeaderValue(this.consumerId));
        }
        if (this.authSignature) {
          headers.set("WM_SEC.AUTH_SIGNATURE", sanitizeHeaderValue(this.authSignature));
        }
        if (this.timestamp) {
          headers.set("WM_SEC.TIMESTAMP", sanitizeHeaderValue(this.timestamp));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = options.body;
        }

        const response = await this.fetchFn(url, init);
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
