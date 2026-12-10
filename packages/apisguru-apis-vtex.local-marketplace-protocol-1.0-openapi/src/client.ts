/**
 * Zero-dependency TypeScript SDK for the VTEX Marketplace Protocol API
 * (`apisguru-apis-vtex.local-marketplace-protocol-1.0-openapi`).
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
  {
    method: "POST",
    path: "/api/checkout/pub/orderForms/simulation",
    operationId: "fulfillment-simulation-external-marketplace",
  },
  {
    method: "POST",
    path: "/portal.vtexcommercestable.com.br/api/mkp-category-mapper/categories/marketplace/{id}",
    operationId: "send-category-mapping-vtex-mapper",
  },
  {
    method: "POST",
    path: "/portal.vtexcommercestable.com.br/api/mkp-category-mapper/connector/register",
    operationId: "vtex-mapper-registration",
  },
  {
    method: "POST",
    path: "/{accountName}.vtexcommercestable.com.br/api/order-integration/orders",
    operationId: "EnqueueNewOrder",
  },
  {
    method: "PUT",
    path: "/{accountName}.vtexcommercestable.com.br/api/order-integration/orders/status",
    operationId: "UpdateOrderStatus",
  },
  {
    method: "POST",
    path: "/{accountName}.{environment}.com.br/api/fulfillment/pvt/orders",
    operationId: "PlaceFulfillmentOrder",
  },
  {
    method: "POST",
    path: "/{accountName}.{environment}.com.br/api/fulfillment/pvt/orders/{orderId}/fulfill",
    operationId: "AuthorizeDispatchForFulfillmentOrder",
  },
  {
    method: "POST",
    path: "/{fulfillmentEndpoint}/pvt/orderForms/simulation",
    operationId: "fulfillment-simulation",
  },
  {
    method: "POST",
    path: "/{fulfillmentEndpoint}/pvt/orders",
    operationId: "order-placement",
  },
  {
    method: "POST",
    path: "/{fulfillmentEndpoint}/pvt/orders/{orderId}/cancel",
    operationId: "mkp-order-cancellation",
  },
  {
    method: "POST",
    path: "/{fulfillmentEndpoint}/pvt/orders/{sellerOrderId}/fulfill",
    operationId: "authorize-fulfillment",
  },
  {
    method: "POST",
    path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/cancel",
    operationId: "cancel-order-in-marketplace",
  },
  {
    method: "POST",
    path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice",
    operationId: "send-invoice",
  },
  {
    method: "POST",
    path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}",
    operationId: "send-tracking-information",
  },
  {
    method: "POST",
    path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}/tracking",
    operationId: "update-tracking-status",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON-ish value accepted as a request body. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Per-path parameter values keyed by the OpenAPI path template name. */
export type PathParams = Record<string, string | number>;

/** Per-operation query parameters. */
export type QueryParams = Record<string, QueryValue>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX application key sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token sent as `X-VTEX-API-AppToken`. */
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Query parameters merged over the typed ones. */
  query?: QueryParams;
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
}

/** Options for operations that take path parameters. */
export interface PathRequestOptions extends RequestOptions {
  /** Values for the `{placeholders}` of the operation path. */
  pathParams?: PathParams;
}

/** Generic request descriptor accepted by {@link OrchidClient.request}. */
export interface RequestInput {
  method: string;
  path: string;
  pathParams?: PathParams;
  query?: QueryParams;
  body?: JsonValue;
  headers?: Record<string, string>;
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

/** Replace `{placeholder}` segments with encoded parameter values. */
export function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const value = params[rawName];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${rawName}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the VTEX Marketplace Protocol API.
 *
 * @example
 * const client = new OrchidClient({ appKey: process.env.APP_KEY, appToken: process.env.APP_TOKEN });
 * const result = await client.fulfillmentSimulationExternalMarketplace({ body: { items: [] } });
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
  buildUrl(path: string, query?: QueryParams): URL {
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

  /** Execute any operation of the API by its raw descriptor. */
  async request<T = unknown>(input: RequestInput): Promise<T> {
    const path = expandPath(input.path, input.pathParams);
    const url = this.buildUrl(path, input.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.appKey !== undefined && !headers.has("X-VTEX-API-AppKey")) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken !== undefined && !headers.has("X-VTEX-API-AppToken")) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        }
        headers.set("Accept", headers.get("Accept") ?? "application/json");

        const init: RequestInit = { method: input.method.toUpperCase(), headers, signal: controller.signal };
        if (input.body !== undefined) {
          headers.set("Content-Type", headers.get("Content-Type") ?? "application/json");
          init.body = JSON.stringify(input.body);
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
        throw new ApiError(`HTTP ${response.status} for ${input.method} ${path}`, response.status, parsed);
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${input.method} ${path}`);
  }

  /** `POST /api/checkout/pub/orderForms/simulation` — fulfillment simulation for an external marketplace. */
  fulfillmentSimulationExternalMarketplace<T = unknown>(
    params: { body?: JsonValue; query?: QueryParams } & RequestOptions = {}
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/api/checkout/pub/orderForms/simulation",
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /portal.vtexcommercestable.com.br/api/mkp-category-mapper/categories/marketplace/{id}` — send category mapping to VTEX Mapper. */
  sendCategoryMappingVtexMapper<T = unknown>(
    params: { id: string | number; body?: JsonValue } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/portal.vtexcommercestable.com.br/api/mkp-category-mapper/categories/marketplace/{id}",
      pathParams: { id: params.id },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /portal.vtexcommercestable.com.br/api/mkp-category-mapper/connector/register` — VTEX Mapper registration. */
  vtexMapperRegistration<T = unknown>(
    params: { body?: JsonValue; query?: QueryParams } & RequestOptions = {}
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/portal.vtexcommercestable.com.br/api/mkp-category-mapper/connector/register",
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{accountName}.vtexcommercestable.com.br/api/order-integration/orders` — new order integration. */
  enqueueNewOrder<T = unknown>(
    params: { accountName: string | number; body?: JsonValue; query?: QueryParams } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{accountName}.vtexcommercestable.com.br/api/order-integration/orders",
      pathParams: { accountName: params.accountName },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `PUT /{accountName}.vtexcommercestable.com.br/api/order-integration/orders/status` — update order status. */
  updateOrderStatus<T = unknown>(
    params: { accountName: string | number; body?: JsonValue; query?: QueryParams } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "PUT",
      path: "/{accountName}.vtexcommercestable.com.br/api/order-integration/orders/status",
      pathParams: { accountName: params.accountName },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{accountName}.{environment}.com.br/api/fulfillment/pvt/orders` — place fulfillment order. */
  placeFulfillmentOrder<T = unknown>(
    params: {
      accountName: string | number;
      environment: string | number;
      body?: JsonValue;
      query?: QueryParams;
    } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{accountName}.{environment}.com.br/api/fulfillment/pvt/orders",
      pathParams: { accountName: params.accountName, environment: params.environment },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{accountName}.{environment}.com.br/api/fulfillment/pvt/orders/{orderId}/fulfill` — authorize dispatch for fulfillment order. */
  authorizeDispatchForFulfillmentOrder<T = unknown>(
    params: {
      accountName: string | number;
      environment: string | number;
      orderId: string | number;
      body?: JsonValue;
      query?: QueryParams;
    } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{accountName}.{environment}.com.br/api/fulfillment/pvt/orders/{orderId}/fulfill",
      pathParams: {
        accountName: params.accountName,
        environment: params.environment,
        orderId: params.orderId,
      },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{fulfillmentEndpoint}/pvt/orderForms/simulation` — fulfillment simulation for an external seller. */
  fulfillmentSimulation<T = unknown>(
    params: { fulfillmentEndpoint: string | number; body?: JsonValue; query?: QueryParams } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{fulfillmentEndpoint}/pvt/orderForms/simulation",
      pathParams: { fulfillmentEndpoint: params.fulfillmentEndpoint },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{fulfillmentEndpoint}/pvt/orders` — order placement. */
  orderPlacement<T = unknown>(
    params: { fulfillmentEndpoint: string | number; body?: JsonValue; query?: QueryParams } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{fulfillmentEndpoint}/pvt/orders",
      pathParams: { fulfillmentEndpoint: params.fulfillmentEndpoint },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{fulfillmentEndpoint}/pvt/orders/{orderId}/cancel` — marketplace order cancellation. */
  mkpOrderCancellation<T = unknown>(
    params: { fulfillmentEndpoint: string | number; orderId: string | number; body?: JsonValue } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{fulfillmentEndpoint}/pvt/orders/{orderId}/cancel",
      pathParams: { fulfillmentEndpoint: params.fulfillmentEndpoint, orderId: params.orderId },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{fulfillmentEndpoint}/pvt/orders/{sellerOrderId}/fulfill` — authorize fulfillment. */
  authorizeFulfillment<T = unknown>(
    params: { fulfillmentEndpoint: string | number; sellerOrderId: string | number; body?: JsonValue } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{fulfillmentEndpoint}/pvt/orders/{sellerOrderId}/fulfill",
      pathParams: { fulfillmentEndpoint: params.fulfillmentEndpoint, sellerOrderId: params.sellerOrderId },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/cancel` — cancel order in marketplace. */
  cancelOrderInMarketplace<T = unknown>(
    params: {
      marketplaceServicesEndpoint: string | number;
      marketplaceOrderId: string | number;
      body?: JsonValue;
    } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/cancel",
      pathParams: {
        marketplaceServicesEndpoint: params.marketplaceServicesEndpoint,
        marketplaceOrderId: params.marketplaceOrderId,
      },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice` — send invoice. */
  sendInvoice<T = unknown>(
    params: {
      marketplaceServicesEndpoint: string | number;
      marketplaceOrderId: string | number;
      body?: JsonValue;
    } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice",
      pathParams: {
        marketplaceServicesEndpoint: params.marketplaceServicesEndpoint,
        marketplaceOrderId: params.marketplaceOrderId,
      },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}` — send tracking information. */
  sendTrackingInformation<T = unknown>(
    params: {
      marketplaceServicesEndpoint: string | number;
      marketplaceOrderId: string | number;
      invoiceNumber: string | number;
      body?: JsonValue;
    } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}",
      pathParams: {
        marketplaceServicesEndpoint: params.marketplaceServicesEndpoint,
        marketplaceOrderId: params.marketplaceOrderId,
        invoiceNumber: params.invoiceNumber,
      },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}/tracking` — update tracking status. */
  updateTrackingStatus<T = unknown>(
    params: {
      marketplaceServicesEndpoint: string | number;
      marketplaceOrderId: string | number;
      invoiceNumber: string | number;
      body?: JsonValue;
    } & RequestOptions
  ): Promise<T> {
    return this.request<T>({
      method: "POST",
      path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}/tracking",
      pathParams: {
        marketplaceServicesEndpoint: params.marketplaceServicesEndpoint,
        marketplaceOrderId: params.marketplaceOrderId,
        invoiceNumber: params.invoiceNumber,
      },
      query: params.query,
      body: params.body,
      headers: params.headers,
      signal: params.signal,
    });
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
