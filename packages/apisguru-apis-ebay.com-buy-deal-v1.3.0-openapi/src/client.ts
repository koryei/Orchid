/**
 * Zero-dependency TypeScript SDK for the eBay Buy Deal API
 * (`apisguru-apis-ebay.com-buy-deal-v1.3.0-openapi`).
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
  { method: "GET", path: "/deal_item", operationId: "getDealItems" },
  { method: "GET", path: "/event", operationId: "getEvents" },
  { method: "GET", path: "/event/{event_id}", operationId: "getEvent" },
  { method: "GET", path: "/event_item", operationId: "getEventItems" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The currency and monetary value of an amount. */
export interface Amount {
  readonly currency?: string;
  readonly value?: string;
}

/** The details for the coupon available for an item. */
export interface Coupon {
  readonly redemptionCode?: string;
  readonly terms?: Terms;
}

/** The terms for an event, as full text and a summary. */
export interface Terms {
  readonly fullText?: string;
  readonly summary?: string;
}

/** The details of an image, such as size and URL. */
export interface Image {
  readonly height?: string;
  readonly imageUrl?: string;
  readonly text?: string;
  readonly width?: string;
}

/** A seller discount with the original price and the discount amount. */
export interface MarketingPrice {
  readonly discountAmount?: Amount;
  readonly discountPercentage?: string;
  readonly originalPrice?: Amount;
  readonly priceTreatment?: string;
}

/** Shipping cost details for an item. */
export interface ShippingOption {
  readonly shippingCost?: Amount;
  readonly shippingCostType?: string;
}

/** The detailed data returned for a deal item. */
export interface DealItem {
  readonly additionalImages?: readonly Image[];
  readonly categoryAncestorIds?: readonly string[];
  readonly categoryId?: string;
  readonly commissionable?: boolean;
  readonly dealAffiliateWebUrl?: string;
  readonly dealEndDate?: string;
  readonly dealStartDate?: string;
  readonly dealWebUrl?: string;
  readonly energyEfficiencyClass?: string;
  readonly image?: Image;
  readonly itemAffiliateWebUrl?: string;
  readonly itemGroupId?: string;
  readonly itemGroupType?: string;
  readonly itemId?: string;
  readonly itemWebUrl?: string;
  readonly legacyItemId?: string;
  readonly marketingPrice?: MarketingPrice;
  readonly price?: Amount;
  readonly qualifiedPrograms?: readonly string[];
  readonly shippingOptions?: readonly ShippingOption[];
  readonly title?: string;
  readonly unitPrice?: Amount;
  readonly unitPricingMeasure?: string;
}

/** The detailed data returned for an event item. */
export interface EventItem {
  readonly additionalImages?: readonly Image[];
  readonly categoryAncestorIds?: readonly string[];
  readonly categoryId?: string;
  readonly energyEfficiencyClass?: string;
  readonly eventId?: string;
  readonly image?: Image;
  readonly itemAffiliateWebUrl?: string;
  readonly itemGroupId?: string;
  readonly itemGroupType?: string;
  readonly itemId?: string;
  readonly itemWebUrl?: string;
  readonly legacyItemId?: string;
  readonly marketingPrice?: MarketingPrice;
  readonly price?: Amount;
  readonly qualifiedPrograms?: readonly string[];
  readonly shippingOptions?: readonly ShippingOption[];
  readonly title?: string;
  readonly unitPrice?: Amount;
  readonly unitPricingMeasure?: string;
}

/** Pagination envelope shared by every search response. */
export interface Pagination {
  readonly href?: string;
  readonly limit?: number;
  readonly next?: string;
  readonly offset?: number;
  readonly prev?: string;
  readonly total?: number;
}

/** The result set for the deal item search. */
export interface DealItemSearchResponse extends Pagination {
  readonly dealItems?: readonly DealItem[];
}

/** The result set for the event search. */
export interface EventSearchResponse extends Pagination {
  readonly events?: readonly Event[];
}

/** The result set for the event item search. */
export interface EventItemSearchResponse extends Pagination {
  readonly eventItems?: readonly EventItem[];
}

/** An eBay sale event with its coupons, images and terms. */
export interface Event {
  readonly applicableCoupons?: readonly Coupon[];
  readonly description?: string;
  readonly endDate?: string;
  readonly eventAffiliateWebUrl?: string;
  readonly eventId?: string;
  readonly eventWebUrl?: string;
  readonly images?: readonly Image[];
  readonly startDate?: string;
  readonly terms?: Terms;
  readonly title?: string;
}

/** A name/value pair describing an error condition. */
export interface ErrorParameter {
  readonly name?: string;
  readonly value?: string;
}

/** The fields that can be returned in an error. */
export interface ErrorInfo {
  readonly category?: string;
  readonly domain?: string;
  readonly errorId?: number;
  readonly inputRefIds?: readonly string[];
  readonly longMessage?: string;
  readonly message?: string;
  readonly outputRefIds?: readonly string[];
  readonly parameters?: readonly ErrorParameter[];
  readonly subdomain?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** eBay marketplace ID sent as `X-EBAY-C-MARKETPLACE-ID`. */
  marketplaceId?: string;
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
  /** Overrides the client timeout for this call only. */
  timeoutMs?: number;
}

/** Query parameters of `GET /deal_item`. */
export interface GetDealItemsParams {
  category_ids?: string;
  commissionable?: string;
  delivery_country?: string;
  limit?: string;
  offset?: string;
}

/** Query parameters of `GET /event`. */
export interface GetEventsParams {
  limit?: string;
  offset?: string;
}

/** Query parameters of `GET /event_item`. */
export interface GetEventItemsParams {
  category_ids?: string;
  delivery_country?: string;
  event_ids: string;
  limit?: string;
  offset?: string;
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

const DEFAULT_BASE_URL = "https://api.ebay.com/buy/deal/v1";
const MARKETPLACE_HEADER = "X-EBAY-C-MARKETPLACE-ID";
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
 * Typed client for the eBay Buy Deal API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.EBAY_TOKEN, marketplaceId: "EBAY_US" });
 * const events = await client.getEvents({ limit: "10" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly marketplaceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.marketplaceId = options.marketplaceId;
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

  /** `GET /deal_item` — a paginated set of deal items. */
  async getDealItems(
    params: GetDealItemsParams = {},
    options: RequestOptions = {}
  ): Promise<DealItemSearchResponse> {
    return this.request<DealItemSearchResponse>("GET", "/deal_item", { ...params }, options);
  }

  /** `GET /event` — all eBay events for the marketplace. */
  async getEvents(params: GetEventsParams = {}, options: RequestOptions = {}): Promise<EventSearchResponse> {
    return this.request<EventSearchResponse>("GET", "/event", { ...params }, options);
  }

  /** `GET /event/{event_id}` — the details of a single eBay event. */
  async getEvent(eventId: string, options: RequestOptions = {}): Promise<Event> {
    if (eventId.length === 0) {
      throw new Error("event_id is required");
    }
    const path = `/event/${encodeURIComponent(eventId)}`;
    return this.request<Event>("GET", path, {}, options);
  }

  /** `GET /event_item` — a paginated set of event items. */
  async getEventItems(
    params: GetEventItemsParams,
    options: RequestOptions = {}
  ): Promise<EventItemSearchResponse> {
    return this.request<EventItemSearchResponse>("GET", "/event_item", { ...params }, options);
  }

  /** Execute a request against a known endpoint path with retries and timeouts. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const timeout = options.timeoutMs ?? this.timeoutMs;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.marketplaceId !== undefined) {
          headers.set(MARKETPLACE_HEADER, sanitizeHeaderValue(this.marketplaceId));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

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
