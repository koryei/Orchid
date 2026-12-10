/**
 * Zero-dependency TypeScript SDK for the Fulfillment.com API v2
 * (`apisguru-apis-fulfillment.com-2.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * OAuth v2 bearer tokens are obtained through {@link FulfillmentClient.createAccessToken}
 * and handed to the client with {@link FulfillmentClient.setAccessToken}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/accounting", operationId: "get-accounting" },
  { method: "GET", path: "/inventory", operationId: "get-inventory" },
  { method: "POST", path: "/oauth/access_token", operationId: "post-oauth-access_token" },
  { method: "GET", path: "/orders", operationId: "get-orders" },
  { method: "POST", path: "/orders", operationId: "post-orders" },
  { method: "DELETE", path: "/orders/{id}", operationId: "delete-orders-id" },
  { method: "GET", path: "/orders/{id}", operationId: "getOrder" },
  { method: "PUT", path: "/orders/{id}/ship", operationId: "put-orders-id-ship" },
  { method: "PUT", path: "/orders/{id}/status", operationId: "put-orders-id-status" },
  { method: "GET", path: "/returns", operationId: "get-returns" },
  { method: "PUT", path: "/returns", operationId: "put-returns" },
  { method: "GET", path: "/track", operationId: "get-track" },
  { method: "GET", path: "/users/me", operationId: "get-users-me" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | null
  | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Standard pagination block returned with list responses. */
export interface Pagination {
  readonly count?: number;
  readonly currentPage?: number;
  readonly total?: number;
  readonly totalPages?: number;
}

/** Standard list envelope metadata. */
export interface ListMeta {
  readonly pagination?: Pagination;
}

/** Standard list envelope. */
export interface ListEnvelope<T> {
  readonly data?: readonly T[];
  readonly meta?: ListMeta;
}

/** Error model returned by the API, with optional context. */
export interface ErrorStandard {
  readonly message?: string;
  readonly context?: readonly Record<string, unknown>[];
}

/** Fee breakdown of one accounted order. */
export interface AccountingFees {
  readonly box?: number;
  readonly envelope?: number;
  readonly fulfillment?: number;
  readonly insert?: number;
  readonly kitting?: number;
  readonly picking?: number;
  readonly postage?: number;
  readonly print?: number;
  readonly total?: number;
}

/** One accounted item. */
export interface AccountingItem {
  readonly id?: number;
  readonly name?: string;
  readonly quantity?: number;
  readonly wmsItemId?: string;
}

/** One accounting record. */
export interface Accounting {
  readonly fees?: AccountingFees;
  readonly itemCount?: number;
  readonly items?: readonly AccountingItem[];
  readonly merchant?: { readonly id?: number; readonly name?: string };
  readonly order?: {
    readonly id?: number;
    readonly invoiceDate?: string;
    readonly merchantOrderId?: number;
    readonly recordedDate?: string;
  };
  readonly warehouse?: { readonly id?: number; readonly shortName?: string };
}

/** One inventory record. */
export interface ItemInventory {
  readonly item?: { readonly id?: number; readonly skuReference?: string };
  readonly merchant?: { readonly name?: string };
  readonly quantity?: { readonly total?: { readonly availableToPromise?: number } };
}

/** OAuth token response. */
export interface AccessTokenResponse {
  readonly access_token?: string;
  readonly expires_in?: number;
  readonly refresh_token?: string;
  readonly token_type?: string;
}

/** Base fields shared by both OAuth grant types. */
export interface AccessTokenRequestBase {
  readonly client_id: string;
  readonly client_secret: string;
  readonly grant_type: "password" | "refresh_token";
  readonly scope?: "oms";
}

/** Password grant request. */
export interface AccessTokenRequestPassword extends AccessTokenRequestBase {
  readonly grant_type: "password";
  readonly username: string;
  readonly password: string;
}

/** Refresh-token grant request. */
export interface AccessTokenRequestRefresh extends AccessTokenRequestBase {
  readonly grant_type: "refresh_token";
  readonly refresh_token: string;
}

/** Either OAuth grant request. */
export type AccessTokenRequest = AccessTokenRequestPassword | AccessTokenRequestRefresh;

/** Consignee embedded in order responses. */
export interface Consignee {
  readonly id?: number;
  readonly address1?: string;
  readonly address2?: string;
  readonly addressLocality?: string;
  readonly addressRegion?: string;
  readonly companyName?: string;
  readonly country?: string;
  readonly email?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly phone?: string;
  readonly postalCode?: string;
  readonly updatedAt?: string;
}

/** Consignee sent when creating an order. */
export interface ConsigneeNew {
  readonly address1: string;
  readonly address2?: string;
  readonly addressLocality: string;
  readonly addressRegion: string;
  readonly companyName?: string;
  readonly country: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly postalCode?: string;
}

/** Status type attached to a status event. */
export interface StatusType {
  readonly code?: string;
  readonly detail?: string;
  readonly detailCode?: string;
  readonly id?: number;
  readonly name?: string;
  readonly stage?: { readonly code?: string; readonly name?: string };
  readonly state?: { readonly code?: string; readonly name?: string };
}

/** Status event of an order. */
export interface StatusEvent {
  readonly id?: number;
  readonly date?: string;
  readonly reason?: string;
  readonly status?: StatusType;
}

/** Tracking number of an order. */
export interface TrackingNumber {
  readonly barcodeScanValue?: string;
  readonly carrier?: { readonly id?: number; readonly name?: string; readonly symbol?: string };
  readonly value?: string;
}

/** Order representation returned by the API. */
export interface OrderResponse {
  readonly id?: number;
  readonly currentStatus?: StatusEvent;
  readonly departDate?: string;
  readonly dispatchDate?: string;
  readonly merchant?: { readonly id?: number; readonly name?: string };
  readonly merchantOrderId?: string;
  readonly merchantShippingMethod?: string;
  readonly originalConsignee?: Consignee;
  readonly parentOrder?: { readonly id?: number };
  readonly purchaseOrderNum?: string;
  readonly recordedOn?: string;
  readonly trackingNumbers?: readonly TrackingNumber[];
  readonly validatedConsignee?: Consignee;
  readonly warehouse?: { readonly id?: number };
  readonly integrator?: string;
}

/** One order line item sent on creation. */
export interface OrderItemRequest {
  readonly sku: string;
  readonly quantity: number;
  readonly declaredValue: string;
}

/** Order creation payload. */
export interface OrderRequest {
  readonly merchantOrderId: string;
  readonly shippingMethod: string;
  readonly recipient: ConsigneeNew;
  readonly items: readonly OrderItemRequest[];
  readonly integrator?: string;
  readonly merchantId?: number;
  readonly notes?: string;
  readonly warehouse?: { readonly id?: number };
}

/** Shipment payload for partner shipping. */
export interface OrderShip {
  readonly trackingNumber: string;
  readonly weightOverride?: number;
}

/** Status update payload for partner shipping. */
export interface StatusTypeSimple {
  readonly reason: string;
  readonly status: { readonly code: string };
}

/** RMA item sent to the returns API. */
export interface RmaItemRequest {
  readonly sku: string;
  readonly quantityExpected: number;
}

/** RMA creation payload. */
export interface RmaRequest {
  readonly items: readonly RmaItemRequest[];
  readonly recipient: ConsigneeNew;
  readonly rmaNumber: string;
  readonly merchantOrderId?: string;
}

/** RMA response payload. */
export interface RmaResponse {
  readonly items?: readonly RmaItemRequest[];
  readonly merchantOrderId?: string;
  readonly recipient?: Consignee;
  readonly rmaNumber?: string;
}

/** One return record. */
export interface ReturnRecord {
  readonly id?: number;
  readonly comments?: string | null;
  readonly createdAt?: string;
  readonly order?: { readonly id?: number; readonly merchantId?: number; readonly merchantOrderId?: string };
  readonly rmaNumber?: string | null;
  readonly status?: { readonly id?: number; readonly title?: string };
  readonly reason?: { readonly id?: number; readonly title?: string };
  readonly updatedAt?: string;
}

/** GeoJSON feature returned by the tracking service. */
export interface TrackingFeature {
  readonly type?: string;
  readonly title?: string;
  readonly id?: number;
  readonly properties?: { readonly name?: string };
  readonly geometry?: {
    readonly type?: string;
    readonly coordinates?: readonly unknown[];
  };
}

/** One carrier dependent tracking event. */
export interface TrackingEvent {
  readonly eventCategory?: string;
  readonly eventCategoryCode?: number;
  readonly eventDateTime?: string;
  readonly eventLocation?: TrackingFeature;
  readonly eventSource?: "carrier" | "internal";
  readonly eventStatus?: string;
}

/** Carrier independent tracking response. */
export interface TrackingResponse {
  readonly fdcOrderId?: number;
  readonly firstCheckedDateTime?: string;
  readonly firstTransitEvent?: string;
  readonly lastCheckedDateTime?: string;
  readonly lastUpdatedDateTime?: string;
  readonly origin?: TrackingFeature;
  readonly destination?: TrackingFeature;
  readonly status?: string;
  readonly statusCategoryCode?: number;
  readonly statusDateTime?: string;
  readonly statusMessage?: string;
  readonly trackedEvents?: readonly TrackingEvent[];
  readonly trackingNumber?: TrackingNumber;
}

/** User profile of the token owner. */
export interface UserContact {
  readonly apiKey?: string;
  readonly contactInfo?: UserContact;
  readonly createDate?: string;
  readonly deptLeader?: boolean;
  readonly id?: number;
  readonly merchant?: { readonly id?: number };
  readonly name?: string;
  readonly status?: boolean;
  readonly updatedAt?: string;
  readonly updatedBy?: string;
  readonly username?: string;
}

/** Paging parameters shared by the list endpoints. */
export interface PageParams {
  readonly page?: number;
  readonly limit?: number;
}

/** Parameters of `GET /accounting`. */
export interface AccountingParams extends PageParams {
  readonly fromDate: string;
  readonly toDate: string;
  readonly hydrate: readonly "items"[];
  readonly warehouseIds?: readonly number[];
  readonly orderIds?: readonly number[];
}

/** Parameters of `GET /inventory`. */
export interface InventoryParams extends PageParams {
  readonly merchantIds?: readonly number[];
  readonly warehouseIds?: readonly number[];
  readonly externalSkuNames?: readonly string[];
}

/** Hydration values accepted by `GET /orders` and `GET /orders/{id}`. */
export type HydrateValue = "integrator" | "lineItems" | "trackingNumbers.carrier";

/** Parameters of `GET /orders`. */
export interface OrdersParams extends PageParams {
  readonly fromDate: string;
  readonly toDate: string;
  readonly merchantIds?: readonly number[];
  readonly warehouseIds?: readonly number[];
  readonly hydrate?: readonly HydrateValue[];
}

/** Parameters of `GET /orders/{id}`. */
export interface OrderParams {
  readonly merchantId?: number;
  readonly hydrate?: readonly HydrateValue[];
}

/** Parameters of `GET /returns`. */
export interface ReturnsParams extends PageParams {
  readonly fromDate: string;
  readonly toDate: string;
}

/** Constructor options for {@link FulfillmentClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer access token sent as `Authorization`. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.fulfillment.com/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value).trim();
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function serializeQueryValue(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return undefined;
    }
    return value.map((entry) => String(entry)).join(",");
  }
  return String(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Options accepted by the internal request helper. */
interface RequestInitOptions {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the Fulfillment.com API v2.
 *
 * @example
 * const client = new FulfillmentClient({ accessToken: process.env.FDC_TOKEN });
 * const orders = await client.listOrders({ fromDate: "2024-01-01T00:00:00Z", toDate: "2024-02-01T00:00:00Z" });
 */
export class FulfillmentClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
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

  /** Replace the bearer token used by every subsequent request. */
  setAccessToken(token: string | undefined): void {
    this.accessToken = token;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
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
    for (const [key, value] of Object.entries(query ?? {})) {
      const serialized = serializeQueryValue(value);
      if (serialized !== undefined) {
        url.searchParams.set(key, serialized);
      }
    }
    return url;
  }

  /** `POST /oauth/access_token` — exchange credentials or a refresh token for an access token. */
  async createAccessToken(
    body: AccessTokenRequest,
    options: RequestOptions = {}
  ): Promise<AccessTokenResponse> {
    if (body.client_id.trim().length === 0 || body.client_secret.trim().length === 0) {
      throw new Error("client_id and client_secret are required");
    }
    const response = await this.request<AccessTokenResponse>("POST", "/oauth/access_token", {
      body: { scope: "oms", ...body },
      options,
    });
    if (typeof response.access_token === "string") {
      this.accessToken = response.access_token;
    }
    return response;
  }

  /** `GET /accounting` — accounting activity during the queried timespan. */
  async listAccounting(
    params: AccountingParams,
    options: RequestOptions = {}
  ): Promise<ListEnvelope<Accounting>> {
    assertDateRange(params.fromDate, params.toDate);
    return this.request<ListEnvelope<Accounting>>("GET", "/accounting", {
      query: { ...params },
      options,
    });
  }

  /** `GET /inventory` — inventory for one or more items. */
  async listInventory(
    params: InventoryParams = {},
    options: RequestOptions = {}
  ): Promise<ListEnvelope<ItemInventory>> {
    return this.request<ListEnvelope<ItemInventory>>("GET", "/inventory", {
      query: { ...params },
      options,
    });
  }

  /** `GET /orders` — retrieve many orders at once. */
  async listOrders(
    params: OrdersParams,
    options: RequestOptions = {}
  ): Promise<ListEnvelope<OrderResponse>> {
    assertDateRange(params.fromDate, params.toDate);
    return this.request<ListEnvelope<OrderResponse>>("GET", "/orders", {
      query: { ...params },
      options,
    });
  }

  /** `POST /orders` — create a new order. */
  async createOrder(body: OrderRequest, options: RequestOptions = {}): Promise<OrderResponse> {
    validateOrderRequest(body);
    return this.request<OrderResponse>("POST", "/orders", { body, options });
  }

  /** `DELETE /orders/{id}` — request the cancellation of an order. */
  async cancelOrder(id: PathValue, options: RequestOptions = {}): Promise<OrderResponse> {
    return this.request<OrderResponse>("DELETE", "/orders/{id}", {
      pathParams: { id },
      options,
    });
  }

  /** `GET /orders/{id}` — order details by FDC id or merchant order id. */
  async getOrder(
    id: PathValue,
    params: OrderParams = {},
    options: RequestOptions = {}
  ): Promise<OrderResponse> {
    return this.request<OrderResponse>("GET", "/orders/{id}", {
      pathParams: { id },
      query: { ...params },
      options,
    });
  }

  /** `PUT /orders/{id}/ship` — ship an order (shipping partners only). */
  async shipOrder(
    id: PathValue,
    body: OrderShip,
    options: RequestOptions = {}
  ): Promise<OrderResponse> {
    if (body.trackingNumber.trim().length === 0) {
      throw new Error("trackingNumber is required");
    }
    return this.request<OrderResponse>("PUT", "/orders/{id}/ship", {
      pathParams: { id },
      body,
      options,
    });
  }

  /** `PUT /orders/{id}/status` — append a status event (shipping partners only). */
  async updateOrderStatus(
    id: PathValue,
    body: StatusTypeSimple,
    options: RequestOptions = {}
  ): Promise<OrderResponse> {
    if (!/^\d{6}$/.test(body.status.code)) {
      throw new Error("status.code must be a six digit code");
    }
    return this.request<OrderResponse>("PUT", "/orders/{id}/status", {
      pathParams: { id },
      body,
      options,
    });
  }

  /** `GET /returns` — summary return activity during the queried timespan. */
  async listReturns(
    params: ReturnsParams,
    options: RequestOptions = {}
  ): Promise<ListEnvelope<ReturnRecord>> {
    assertDateRange(params.fromDate, params.toDate);
    return this.request<ListEnvelope<ReturnRecord>>("GET", "/returns", {
      query: { ...params },
      options,
    });
  }

  /** `PUT /returns` — inform FDC of an expected return. */
  async createReturn(body: RmaRequest, options: RequestOptions = {}): Promise<RmaResponse> {
    if (body.items.length === 0) {
      throw new Error("items must contain at least one RMA item");
    }
    if (body.rmaNumber.trim().length === 0) {
      throw new Error("rmaNumber is required");
    }
    return this.request<RmaResponse>("PUT", "/returns", { body, options });
  }

  /** `GET /track` — carrier independent tracking events for a package. */
  async trackPackage(
    trackingNumber: string,
    options: RequestOptions = {}
  ): Promise<TrackingResponse> {
    if (trackingNumber.trim().length === 0) {
      throw new Error("trackingNumber is required");
    }
    return this.request<TrackingResponse>("GET", "/track", {
      query: { trackingNumber },
      options,
    });
  }

  /** `GET /users/me` — profile of the access token owner. */
  async getCurrentUser(options: RequestOptions = {}): Promise<UserContact> {
    return this.request<UserContact>("GET", "/users/me", { options });
  }

  private async request<T>(method: string, path: string, init: RequestInitOptions): Promise<T> {
    const url = this.buildUrl(path, init.pathParams ?? {}, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const signal = init.options?.signal;
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text);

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
        signal?.removeEventListener("abort", forwardAbort);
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

function assertDateRange(fromDate: string, toDate: string): void {
  if (fromDate.trim().length === 0 || toDate.trim().length === 0) {
    throw new Error("fromDate and toDate are required");
  }
  const from = Date.parse(fromDate);
  const to = Date.parse(toDate);
  if (Number.isNaN(from) || Number.isNaN(to)) {
    throw new Error("fromDate and toDate must be ISO 8601 date-times");
  }
  if (from > to) {
    throw new Error("fromDate must be before or at toDate");
  }
}

function validateOrderRequest(body: OrderRequest): void {
  if (body.merchantOrderId.trim().length === 0) {
    throw new Error("merchantOrderId is required");
  }
  if (body.items.length === 0) {
    throw new Error("items must contain at least one line item");
  }
  for (const item of body.items) {
    if (item.quantity < 1) {
      throw new Error(`quantity must be >= 1 for sku ${item.sku}`);
    }
    if (!/^[0-9.]+$/.test(item.declaredValue)) {
      throw new Error(`declaredValue must be a numeric string for sku ${item.sku}`);
    }
  }
}

/** Convenience factory mirroring `new FulfillmentClient(options)`. */
export function createClient(options: ClientOptions = {}): FulfillmentClient {
  return new FulfillmentClient(options);
}
