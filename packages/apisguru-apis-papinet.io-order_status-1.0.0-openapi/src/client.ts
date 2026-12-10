/**
 * Zero-dependency TypeScript SDK for the papiNet Order Status API
 * (`apisguru-apis-papinet.io-order_status-1.0.0-openapi`).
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
  { method: "GET", path: "/orders", operationId: "listOrders" },
  { method: "GET", path: "/orders/{orderId}", operationId: "getOrder" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Order lifecycle status. */
export type OrderStatus = "Active" | "Cancelled" | "Completed";

/** Order line item status. */
export type OrderLineItemStatus =
  | "Cancelled"
  | "Completed"
  | "Confirmed"
  | "Pending"
  | "ProductionCompleted"
  | "ShipmentCompleted";

/** Hypermedia link object used by papiNet pagination. */
export interface Link {
  readonly href?: string;
}

/** Pagination links returned alongside list payloads. */
export interface PaginationLinks {
  readonly first?: Link;
  readonly last?: Link;
  readonly next: Link;
  readonly prev?: Link;
}

/** Compact order summary. */
export interface OrderHeader {
  readonly id: string;
  readonly numberOfLineItems: number;
  readonly orderNumber: string;
  readonly orderStatus: OrderStatus;
}

/** A single quantity entry on an order line item. */
export interface OrderLineItemQuantity {
  readonly quantityContext?: string;
  readonly quantityType?: string;
  readonly quantityUOM?: string;
  readonly quantityValue?: number;
}

/** One line of an order. */
export interface OrderLineItem {
  readonly changeable?: boolean;
  readonly id: string;
  readonly orderLineItemNumber: number;
  readonly orderLineItemStatus: OrderLineItemStatus;
  readonly quantities?: readonly OrderLineItemQuantity[];
}

/** Full order with its paginated line items. */
export interface Order extends OrderHeader {
  readonly links?: PaginationLinks;
  readonly orderLineItems?: readonly OrderLineItem[];
}

/** Paginated list of orders. */
export interface ListOfOrders {
  readonly links?: PaginationLinks;
  readonly orders?: readonly OrderHeader[];
}

/** Parameters accepted by {@link OrchidClient.listOrders}. */
export interface ListOrdersParams {
  orderStatus?: OrderStatus;
  offset?: string;
  limit?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://papinet.papinet.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ORDER_STATUSES: readonly OrderStatus[] = ["Active", "Cancelled", "Completed"];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the papiNet Order Status API.
 *
 * @example
 * const client = new OrchidClient();
 * const orders = await client.listOrders({ orderStatus: "Active", limit: "10" });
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

  /** `GET /orders` — paginated list of all orders. */
  async listOrders(params: ListOrdersParams = {}, options: RequestOptions = {}): Promise<ListOfOrders> {
    if (params.orderStatus !== undefined && !ORDER_STATUSES.includes(params.orderStatus)) {
      throw new Error(`Invalid orderStatus: ${params.orderStatus}`);
    }
    return this.request<ListOfOrders>(
      "GET",
      "/orders",
      { orderStatus: params.orderStatus, offset: params.offset, limit: params.limit },
      options
    );
  }

  /** `GET /orders/{orderId}` — details of one order including its line items. */
  async getOrder(orderId: string, options: RequestOptions = {}): Promise<Order> {
    const segment = encodePathSegment(orderId);
    return this.request<Order>("GET", `/orders/${segment}`, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
