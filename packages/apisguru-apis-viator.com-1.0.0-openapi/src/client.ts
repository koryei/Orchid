/**
 * Zero-dependency TypeScript SDK for the Viator Partner API
 * (`apisguru-apis-viator.com-1.0.0-openapi`).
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
  { method: "POST", path: "/available/products", operationId: "availableProducts" },
  { method: "POST", path: "/booking/availability", operationId: "bookingAvailability" },
  { method: "GET", path: "/booking/availability/dates", operationId: "bookingAvailabilityDates" },
  { method: "POST", path: "/booking/availability/tourgrades", operationId: "bookingAvailabilityTourgrades" },
  {
    method: "POST",
    path: "/booking/availability/tourgrades/pricingmatrix",
    operationId: "bookingAvailabilityTourgradesPricingmatrix",
  },
  { method: "POST", path: "/booking/book", operationId: "bookingBook" },
  { method: "POST", path: "/booking/calculateprice", operationId: "bookingCalculateprice" },
  { method: "GET", path: "/booking/hotels", operationId: "bookingHotels" },
  { method: "GET", path: "/booking/mybookings", operationId: "bookingMybookings" },
  { method: "GET", path: "/booking/pastbooking", operationId: "bookingPastbooking" },
  { method: "POST", path: "/booking/pricingmatrix", operationId: "bookingPricingmatrix" },
  { method: "POST", path: "/booking/status", operationId: "bookingStatus" },
  { method: "POST", path: "/booking/status/items", operationId: "bookingStatusItems" },
  { method: "GET", path: "/booking/voucher", operationId: "bookingVoucher" },
  { method: "GET", path: "/bookings/cancel-reasons", operationId: "cancellationReasons" },
  { method: "POST", path: "/bookings/{booking-reference}/cancel", operationId: "cancelBooking" },
  { method: "GET", path: "/bookings/{booking-reference}/cancel-quote", operationId: "cancelBookingQuote" },
  { method: "GET", path: "/health/check", operationId: "healthCheck" },
  { method: "POST", path: "/merchant/cancellation", operationId: "merchantCancellation" },
  { method: "GET", path: "/product", operationId: "product" },
  { method: "GET", path: "/product/photos", operationId: "productPhotos" },
  { method: "GET", path: "/product/reviews", operationId: "productReviews" },
  { method: "POST", path: "/search/freetext", operationId: "searchFreetext" },
  { method: "POST", path: "/search/products", operationId: "searchProducts" },
  { method: "POST", path: "/search/products/codes", operationId: "searchProductsCodes" },
  { method: "POST", path: "/taxonomy/attractions", operationId: "taxonomyAttractions" },
  { method: "GET", path: "/taxonomy/categories", operationId: "taxonomyCategories" },
  { method: "GET", path: "/taxonomy/destinations", operationId: "taxonomyDestinations" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value. */
export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
/** A JSON object shape; optional interface members are permitted. */
export type JsonObject = { [key: string]: JsonValue | undefined };

/**
 * Shared envelope returned by most Viator services: `data` plus the standard
 * status fields (`success`, `errorMessage`, `vmid`, `dateStamp`, ...).
 */
export interface ApiResponse<T extends JsonValue = JsonValue> extends JsonObject {
  readonly data?: T;
  readonly success?: boolean;
  readonly totalCount?: number;
  readonly vmid?: string;
  readonly dateStamp?: string;
  readonly errorMessage?: JsonValue;
  readonly errorMessageText?: JsonValue;
  readonly errorType?: JsonValue;
  readonly errorName?: JsonValue;
  readonly errorReference?: JsonValue;
  readonly errorCodes?: JsonValue;
}

/** Response of `GET /health/check`. */
export interface HealthCheckResponse extends JsonObject {
  readonly allGood?: boolean | null;
  readonly capiOk?: boolean | null;
  readonly dbOk?: boolean | null;
  readonly memcachedOk?: boolean | null;
  readonly message?: string | null;
}

/** One entry returned by `GET /bookings/cancel-reasons`. */
export interface CancellationReason extends JsonObject {
  readonly cancellationReasonCode?: string;
  readonly cancellationReasonText?: string;
}

/** Response of `GET /bookings/{booking-reference}/cancel-quote`. */
export interface CancelBookingQuoteResponse extends JsonObject {
  readonly bookingId?: string;
  readonly status?: string;
  readonly refundDetails?: JsonValue;
}

/** Response of `POST /bookings/{booking-reference}/cancel`. */
export interface CancelBookingResponse extends JsonObject {
  readonly bookingId?: string;
  readonly status?: string;
  readonly reason?: string;
}

/** Body of `POST /bookings/{booking-reference}/cancel`. */
export interface CancellationRequest extends JsonObject {
  readonly reasonCode: string;
}

/** Query parameters of `GET /product`. */
export interface ProductQuery {
  readonly code?: string;
  readonly currencyCode?: string;
  readonly sortOrder?: string;
  readonly voucherOption?: "VOUCHER_PAPER_ONLY" | "VOUCHER_E";
  readonly showUnavailable?: boolean;
  readonly excludeTourGradeAvailability?: boolean;
}

/** Query parameters of `GET /product/photos`. */
export interface ProductPhotosQuery {
  readonly code?: string;
  readonly topX?: string;
  readonly showUnavailable?: boolean;
}

/** Query parameters of `GET /product/reviews`. */
export interface ProductReviewsQuery extends ProductPhotosQuery {
  readonly sortOrder?: string;
}

/** Query parameters of `GET /booking/availability/dates`. */
export interface AvailabilityDatesQuery {
  readonly productCode?: string;
}

/** Query parameters of `GET /booking/hotels`. */
export interface HotelsQuery {
  readonly productCode?: string;
  readonly destId?: number;
}

/** Query parameters of `GET /booking/mybookings`. */
export interface MyBookingsQuery {
  readonly voucherKey?: string;
  readonly email?: string;
  readonly itineraryOrItemId?: string;
}

/** Query parameters of `GET /booking/pastbooking`. */
export interface PastBookingQuery {
  readonly voucherKey?: string;
  readonly email?: string;
  readonly itemId?: string;
}

/** Query parameters of `GET /booking/voucher`. */
export interface VoucherQuery {
  readonly leadLastName?: string;
  readonly itemId?: number;
  readonly embeddedResources?: boolean;
  readonly voucherKey?: string;
  readonly fullHTML?: boolean;
  readonly mobileVoucher?: boolean;
}

/** Query parameters of `GET /taxonomy/categories`. */
export interface CategoriesQuery {
  readonly destId?: number;
}

/** Constructor options for {@link ViatorClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `exp-api-key` header value. */
  apiKey?: string;
  /** Legacy `apiKey` query parameter value. */
  legacyApiKey?: string;
  /** `Accept-Language` header value. */
  acceptLanguage?: string;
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

/** Arguments of the request pipeline. */
interface CallParams {
  readonly query?: Record<string, QueryValue>;
  readonly path?: Record<string, string>;
  readonly body?: JsonObject;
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

const DEFAULT_BASE_URL = "https://viatorapi.viator.com/service";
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

function parseBody(text: string, ok: boolean): JsonValue {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, values: Record<string, string> | undefined): string {
  if (!values) {
    return template;
  }
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.split(`{${key}}`).join(encodeURIComponent(value));
  }
  return result;
}

function decodeObject<T extends JsonObject>(value: JsonValue): T {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError("Expected a JSON object response", 200, value);
  }
  return value as T;
}

function decodeArray<T extends JsonObject>(value: JsonValue): T[] {
  if (!Array.isArray(value)) {
    throw new ApiError("Expected a JSON array response", 200, value);
  }
  return value.map((entry) => decodeObject<T>(entry));
}

/**
 * Typed client for the Viator Partner API.
 *
 * @example
 * const client = new ViatorClient({ apiKey: process.env.EXP_API_KEY });
 * const destinations = await client.taxonomyDestinations();
 */
export class ViatorClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly legacyApiKey: string | undefined;
  private readonly acceptLanguage: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.legacyApiKey = options.legacyApiKey;
    this.acceptLanguage = options.acceptLanguage;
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
    if (this.legacyApiKey !== undefined) {
      url.searchParams.set("apiKey", this.legacyApiKey);
    }
    return url;
  }

  /** `POST /available/products` - find products available for a date range. */
  async availableProducts(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/available/products", { body, signal: options.signal })
    );
  }

  /** `POST /booking/availability` - cheapest available tour grade per day. */
  async bookingAvailability(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/booking/availability", { body, signal: options.signal })
    );
  }

  /** `GET /booking/availability/dates` - dates on which a product operates. */
  async bookingAvailabilityDates(
    query: AvailabilityDatesQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("GET", "/booking/availability/dates", {
        query: { productCode: query.productCode },
        signal: options.signal,
      })
    );
  }

  /** `POST /booking/availability/tourgrades` - available tour grades for a day. */
  async bookingAvailabilityTourgrades(
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/booking/availability/tourgrades", { body, signal: options.signal })
    );
  }

  /** `POST /booking/availability/tourgrades/pricingmatrix` - month pricing matrix. */
  async bookingAvailabilityTourgradesPricingmatrix(
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/booking/availability/tourgrades/pricingmatrix", {
        body,
        signal: options.signal,
      })
    );
  }

  /** `POST /booking/book` - make a booking. */
  async bookingBook(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/booking/book", { body, signal: options.signal })
    );
  }

  /** `POST /booking/calculateprice` - confirm price and availability before booking. */
  async bookingCalculateprice(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/booking/calculateprice", { body, signal: options.signal })
    );
  }

  /** `GET /booking/hotels` - hotel pick-up points for a product or destination. */
  async bookingHotels(query: HotelsQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("GET", "/booking/hotels", {
        query: { productCode: query.productCode, destId: query.destId },
        signal: options.signal,
      })
    );
  }

  /** `GET /booking/mybookings` - future bookings for a user. */
  async bookingMybookings(query: MyBookingsQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("GET", "/booking/mybookings", {
        query: {
          voucherKey: query.voucherKey,
          email: query.email,
          itineraryOrItemId: query.itineraryOrItemId,
        },
        signal: options.signal,
      })
    );
  }

  /** `GET /booking/pastbooking` - details of a single past booking. */
  async bookingPastbooking(query: PastBookingQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("GET", "/booking/pastbooking", {
        query: { voucherKey: query.voucherKey, email: query.email, itemId: query.itemId },
        signal: options.signal,
      })
    );
  }

  /** `POST /booking/pricingmatrix` - pricing matrix for tour grades and pax mixes. */
  async bookingPricingmatrix(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/booking/pricingmatrix", { body, signal: options.signal })
    );
  }

  /** `POST /booking/status` - booking status for many items. */
  async bookingStatus(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/booking/status", { body, signal: options.signal })
    );
  }

  /** `POST /booking/status/items` - brief booking statuses. */
  async bookingStatusItems(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/booking/status/items", { body, signal: options.signal })
    );
  }

  /** `GET /booking/voucher` - HTML voucher for an itinerary or item. */
  async bookingVoucher(query: VoucherQuery = {}, options: RequestOptions = {}): Promise<ApiResponse<string>> {
    return decodeObject<ApiResponse<string>>(
      await this.request("GET", "/booking/voucher", {
        query: {
          leadLastName: query.leadLastName,
          itemId: query.itemId,
          embeddedResources: query.embeddedResources,
          voucherKey: query.voucherKey,
          fullHTML: query.fullHTML,
          mobileVoucher: query.mobileVoucher,
        },
        signal: options.signal,
      })
    );
  }

  /** `GET /bookings/cancel-reasons` - valid cancellation reason codes. */
  async cancellationReasons(options: RequestOptions = {}): Promise<CancellationReason[]> {
    return decodeArray<CancellationReason>(
      await this.request("GET", "/bookings/cancel-reasons", { signal: options.signal })
    );
  }

  /** `POST /bookings/{booking-reference}/cancel` - cancel a booking. */
  async cancelBooking(
    bookingReference: string,
    request: CancellationRequest,
    options: RequestOptions = {}
  ): Promise<CancelBookingResponse> {
    return decodeObject<CancelBookingResponse>(
      await this.request("POST", "/bookings/{booking-reference}/cancel", {
        path: { "booking-reference": bookingReference },
        body: request,
        signal: options.signal,
      })
    );
  }

  /** `GET /bookings/{booking-reference}/cancel-quote` - refund quote for a booking. */
  async cancelBookingQuote(
    bookingReference: string,
    options: RequestOptions = {}
  ): Promise<CancelBookingQuoteResponse> {
    return decodeObject<CancelBookingQuoteResponse>(
      await this.request("GET", "/bookings/{booking-reference}/cancel-quote", {
        path: { "booking-reference": bookingReference },
        signal: options.signal,
      })
    );
  }

  /** `GET /health/check` - API and API-key health. */
  async healthCheck(options: RequestOptions = {}): Promise<HealthCheckResponse> {
    return decodeObject<HealthCheckResponse>(
      await this.request("GET", "/health/check", { signal: options.signal })
    );
  }

  /** `POST /merchant/cancellation` - legacy booking cancellation. */
  async merchantCancellation(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/merchant/cancellation", { body, signal: options.signal })
    );
  }

  /** `GET /product` - full product details for a display page and booking. */
  async product(query: ProductQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("GET", "/product", {
        query: {
          code: query.code,
          currencyCode: query.currencyCode,
          sortOrder: query.sortOrder,
          voucherOption: query.voucherOption,
          showUnavailable: query.showUnavailable,
          excludeTourGradeAvailability: query.excludeTourGradeAvailability,
        },
        signal: options.signal,
      })
    );
  }

  /** `GET /product/photos` - user-submitted product photos. */
  async productPhotos(query: ProductPhotosQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("GET", "/product/photos", {
        query: { code: query.code, topX: query.topX, showUnavailable: query.showUnavailable },
        signal: options.signal,
      })
    );
  }

  /** `GET /product/reviews` - user-submitted product reviews. */
  async productReviews(query: ProductReviewsQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("GET", "/product/reviews", {
        query: {
          code: query.code,
          sortOrder: query.sortOrder,
          topX: query.topX,
          showUnavailable: query.showUnavailable,
        },
        signal: options.signal,
      })
    );
  }

  /** `POST /search/freetext` - free-text search across products and destinations. */
  async searchFreetext(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/search/freetext", { body, signal: options.signal })
    );
  }

  /** `POST /search/products` - search products by destination, attraction, category or dates. */
  async searchProducts(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/search/products", { body, signal: options.signal })
    );
  }

  /** `POST /search/products/codes` - product details for a list of product codes. */
  async searchProductsCodes(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/search/products/codes", { body, signal: options.signal })
    );
  }

  /** `POST /taxonomy/attractions` - attractions and their `seoId` identifiers. */
  async taxonomyAttractions(body: JsonObject = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("POST", "/taxonomy/attractions", { body, signal: options.signal })
    );
  }

  /** `GET /taxonomy/categories` - product categories and subcategories. */
  async taxonomyCategories(query: CategoriesQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("GET", "/taxonomy/categories", {
        query: { destId: query.destId },
        signal: options.signal,
      })
    );
  }

  /** `GET /taxonomy/destinations` - all destinations with parent identifiers. */
  async taxonomyDestinations(options: RequestOptions = {}): Promise<ApiResponse> {
    return decodeObject<ApiResponse>(
      await this.request("GET", "/taxonomy/destinations", { signal: options.signal })
    );
  }

  private async request(method: string, path: string, params: CallParams = {}): Promise<JsonValue> {
    const url = this.buildUrl(fillPath(path, params.path), params.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.acceptLanguage !== undefined) {
          headers.set("Accept-Language", sanitizeHeaderValue(this.acceptLanguage));
        }
        if (this.apiKey !== undefined) {
          headers.set("exp-api-key", sanitizeHeaderValue(this.apiKey));
        }
        let payload: string | undefined;
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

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
        params.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new ViatorClient(options)`. */
export function createClient(options: ClientOptions = {}): ViatorClient {
  return new ViatorClient(options);
}
