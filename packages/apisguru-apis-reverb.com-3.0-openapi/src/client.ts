/**
 * Zero-dependency TypeScript SDK for the Reverb API
 * (`apisguru-apis-reverb.com-3.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPathTemplate, toSearchParams, type Params, type PathValue, type Query } from "./query";

export type { Params, PathValue, Query };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer access token sent as `Authorization: Bearer <token>`. */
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

/** Accepted by operations that carry a JSON request body. */
export interface BodyOptions {
  /** JSON request body, serialised with `JSON.stringify`. */
  body?: unknown;
  signal?: AbortSignal;
}

/** Options accepted by every SDK call. */
export interface CallOptions {
  /** Values for the `{placeholders}` of a path template. */
  path?: Params;
  /** Query-string parameters; array values are comma-joined. */
  query?: Query;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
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

const DEFAULT_BASE_URL = "https://api.reverb.com/api";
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/articles", operationId: "getArticles" },
  { method: "GET", path: "/articles/categories", operationId: "getArticlesCategories" },
  { method: "GET", path: "/categories", operationId: "getCategories" },
  { method: "GET", path: "/categories/flat", operationId: "getCategoriesFlat" },
  { method: "GET", path: "/categories/taxonomy", operationId: "getCategoriesTaxonomy" },
  { method: "GET", path: "/categories/{product_type}/{category}", operationId: "getCategoriesProductTypeCategory" },
  { method: "GET", path: "/categories/{uuid}", operationId: "getCategoriesUuid" },
  { method: "GET", path: "/comparison_shopping_pages", operationId: "getComparisonShoppingPages" },
  { method: "GET", path: "/comparison_shopping_pages/find", operationId: "getComparisonShoppingPagesFind" },
  { method: "GET", path: "/comparison_shopping_pages/{id}", operationId: "getComparisonShoppingPagesId" },
  { method: "GET", path: "/comparison_shopping_pages/{id}/listings", operationId: "getComparisonShoppingPagesIdListings" },
  { method: "GET", path: "/comparison_shopping_pages/{id}/reviews", operationId: "getComparisonShoppingPagesIdReviews" },
  { method: "POST", path: "/conversations/{conversation_id}/offer", operationId: "postConversationsConversationIdOffer" },
  { method: "POST", path: "/conversations/{id}/offer", operationId: "postConversationsIdOffer" },
  { method: "GET", path: "/countries", operationId: "getCountries" },
  { method: "GET", path: "/csps", operationId: "getCsps" },
  { method: "GET", path: "/csps/categories", operationId: "getCspsCategories" },
  { method: "GET", path: "/csps/find", operationId: "getCspsFind" },
  { method: "GET", path: "/csps/{id}", operationId: "getCspsId" },
  { method: "GET", path: "/curated_sets/{slug}", operationId: "getCuratedSetsSlug" },
  { method: "GET", path: "/currencies/display", operationId: "getCurrenciesDisplay" },
  { method: "GET", path: "/currencies/listing", operationId: "getCurrenciesListing" },
  { method: "GET", path: "/feedback/{feedback_id}", operationId: "getFeedbackFeedbackId" },
  { method: "GET", path: "/handpicked/{slug}", operationId: "getHandpickedSlug" },
  { method: "GET", path: "/listing_conditions", operationId: "getListingConditions" },
  { method: "GET", path: "/listings", operationId: "getListings" },
  { method: "POST", path: "/listings", operationId: "postListings" },
  { method: "GET", path: "/listings/all", operationId: "getListingsAll" },
  { method: "GET", path: "/listings/facets/seller_location", operationId: "getListingsFacetsSellerLocation" },
  { method: "GET", path: "/listings/{id}/negotiation", operationId: "getListingsIdNegotiation" },
  { method: "POST", path: "/listings/{id}/offer", operationId: "postListingsIdOffer" },
  { method: "GET", path: "/listings/{listing_id}/bump", operationId: "getListingsListingIdBump" },
  { method: "POST", path: "/listings/{listing_id}/bump/{budget_type}", operationId: "postListingsListingIdBumpBudgetType" },
  { method: "POST", path: "/listings/{listing_id}/conversations", operationId: "postListingsListingIdConversations" },
  { method: "GET", path: "/listings/{listing_id}/images", operationId: "getListingsListingIdImages" },
  { method: "DELETE", path: "/listings/{listing_id}/images/{image_id}", operationId: "deleteListingsListingIdImagesImageId" },
  { method: "GET", path: "/listings/{listing_id}/sales", operationId: "getListingsListingIdSales" },
  { method: "DELETE", path: "/listings/{slug}", operationId: "deleteListingsSlug" },
  { method: "GET", path: "/listings/{slug}", operationId: "getListingsSlug" },
  { method: "PUT", path: "/listings/{slug}", operationId: "putListingsSlug" },
  { method: "GET", path: "/listings/{slug}/edit", operationId: "getListingsSlugEdit" },
  { method: "POST", path: "/listings/{slug}/flag", operationId: "postListingsSlugFlag" },
  { method: "GET", path: "/listings/{slug}/reviews", operationId: "getListingsSlugReviews" },
  { method: "POST", path: "/listings/{slug}/reviews", operationId: "postListingsSlugReviews" },
  { method: "GET", path: "/listings/{slug}/similar_listings", operationId: "getListingsSlugSimilarListings" },
  { method: "GET", path: "/my/account", operationId: "getMyAccount" },
  { method: "PUT", path: "/my/account", operationId: "putMyAccount" },
  { method: "GET", path: "/my/addresses", operationId: "getMyAddresses" },
  { method: "POST", path: "/my/addresses", operationId: "postMyAddresses" },
  { method: "DELETE", path: "/my/addresses/{address_id}", operationId: "deleteMyAddressesAddressId" },
  { method: "PUT", path: "/my/addresses/{address_id}", operationId: "putMyAddressesAddressId" },
  { method: "GET", path: "/my/conversations", operationId: "getMyConversations" },
  { method: "POST", path: "/my/conversations", operationId: "postMyConversations" },
  { method: "POST", path: "/my/conversations/{conversation_id}/messages", operationId: "postMyConversationsConversationIdMessages" },
  { method: "GET", path: "/my/conversations/{id}", operationId: "getMyConversationsId" },
  { method: "PUT", path: "/my/conversations/{id}", operationId: "putMyConversationsId" },
  { method: "GET", path: "/my/counts", operationId: "getMyCounts" },
  { method: "DELETE", path: "/my/curated_set/product/{product_id}", operationId: "deleteMyCuratedSetProductProductId" },
  { method: "POST", path: "/my/curated_set/product/{product_id}", operationId: "postMyCuratedSetProductProductId" },
  { method: "GET", path: "/my/feed", operationId: "getMyFeed" },
  { method: "GET", path: "/my/feed/customize", operationId: "getMyFeedCustomize" },
  { method: "GET", path: "/my/feed/grid", operationId: "getMyFeedGrid" },
  { method: "GET", path: "/my/feedback/received", operationId: "getMyFeedbackReceived" },
  { method: "GET", path: "/my/feedback/sent", operationId: "getMyFeedbackSent" },
  { method: "GET", path: "/my/follows", operationId: "getMyFollows" },
  { method: "GET", path: "/my/follows/articles", operationId: "getMyFollowsArticles" },
  { method: "POST", path: "/my/follows/articles", operationId: "postMyFollowsArticles" },
  { method: "DELETE", path: "/my/follows/brands/{slug}", operationId: "deleteMyFollowsBrandsSlug" },
  { method: "GET", path: "/my/follows/brands/{slug}", operationId: "getMyFollowsBrandsSlug" },
  { method: "POST", path: "/my/follows/brands/{slug}", operationId: "postMyFollowsBrandsSlug" },
  { method: "DELETE", path: "/my/follows/categories/{category}/{subcategory}", operationId: "deleteMyFollowsCategoriesCategorySubcategory" },
  { method: "GET", path: "/my/follows/categories/{category}/{subcategory}", operationId: "getMyFollowsCategoriesCategorySubcategory" },
  { method: "POST", path: "/my/follows/categories/{category}/{subcategory}", operationId: "postMyFollowsCategoriesCategorySubcategory" },
  { method: "DELETE", path: "/my/follows/categories/{identifier}", operationId: "deleteMyFollowsCategoriesIdentifier" },
  { method: "GET", path: "/my/follows/categories/{identifier}", operationId: "getMyFollowsCategoriesIdentifier" },
  { method: "POST", path: "/my/follows/categories/{identifier}", operationId: "postMyFollowsCategoriesIdentifier" },
  { method: "POST", path: "/my/follows/categories/{uuid}", operationId: "postMyFollowsCategoriesUuid" },
  { method: "DELETE", path: "/my/follows/collections/{slug}", operationId: "deleteMyFollowsCollectionsSlug" },
  { method: "GET", path: "/my/follows/collections/{slug}", operationId: "getMyFollowsCollectionsSlug" },
  { method: "POST", path: "/my/follows/collections/{slug}", operationId: "postMyFollowsCollectionsSlug" },
  { method: "DELETE", path: "/my/follows/handpicked/{slug}", operationId: "deleteMyFollowsHandpickedSlug" },
  { method: "GET", path: "/my/follows/handpicked/{slug}", operationId: "getMyFollowsHandpickedSlug" },
  { method: "POST", path: "/my/follows/handpicked/{slug}", operationId: "postMyFollowsHandpickedSlug" },
  { method: "GET", path: "/my/follows/search", operationId: "getMyFollowsSearch" },
  { method: "POST", path: "/my/follows/search", operationId: "postMyFollowsSearch" },
  { method: "DELETE", path: "/my/follows/shops/{slug}", operationId: "deleteMyFollowsShopsSlug" },
  { method: "GET", path: "/my/follows/shops/{slug}", operationId: "getMyFollowsShopsSlug" },
  { method: "POST", path: "/my/follows/shops/{slug}", operationId: "postMyFollowsShopsSlug" },
  { method: "DELETE", path: "/my/follows/{follow_id}", operationId: "deleteMyFollowsFollowId" },
  { method: "DELETE", path: "/my/follows/{follow_id}/alert", operationId: "deleteMyFollowsFollowIdAlert" },
  { method: "POST", path: "/my/follows/{follow_id}/alert", operationId: "postMyFollowsFollowIdAlert" },
  { method: "GET", path: "/my/listings", operationId: "getMyListings" },
  { method: "GET", path: "/my/listings/drafts", operationId: "getMyListingsDrafts" },
  { method: "GET", path: "/my/listings/negotiations", operationId: "getMyListingsNegotiations" },
  { method: "PUT", path: "/my/listings/{slug}/state/end", operationId: "putMyListingsSlugStateEnd" },
  { method: "GET", path: "/my/lists", operationId: "getMyLists" },
  { method: "GET", path: "/my/negotiations/buying", operationId: "getMyNegotiationsBuying" },
  { method: "GET", path: "/my/negotiations/{id}", operationId: "getMyNegotiationsId" },
  { method: "POST", path: "/my/negotiations/{id}/accept", operationId: "postMyNegotiationsIdAccept" },
  { method: "POST", path: "/my/negotiations/{id}/counter", operationId: "postMyNegotiationsIdCounter" },
  { method: "POST", path: "/my/negotiations/{id}/decline", operationId: "postMyNegotiationsIdDecline" },
  { method: "GET", path: "/my/orders/awaiting_feedback", operationId: "getMyOrdersAwaitingFeedback" },
  { method: "GET", path: "/my/orders/buying/all", operationId: "getMyOrdersBuyingAll" },
  { method: "GET", path: "/my/orders/buying/by_uuid/{uuid}", operationId: "getMyOrdersBuyingByUuidUuid" },
  { method: "GET", path: "/my/orders/buying/unpaid", operationId: "getMyOrdersBuyingUnpaid" },
  { method: "GET", path: "/my/orders/buying/{id}", operationId: "getMyOrdersBuyingId" },
  { method: "POST", path: "/my/orders/buying/{id}/mark_received", operationId: "postMyOrdersBuyingIdMarkReceived" },
  { method: "GET", path: "/my/orders/selling/all", operationId: "getMyOrdersSellingAll" },
  { method: "GET", path: "/my/orders/selling/awaiting_shipment", operationId: "getMyOrdersSellingAwaitingShipment" },
  { method: "GET", path: "/my/orders/selling/buyer_history/{buyer_id}", operationId: "getMyOrdersSellingBuyerHistoryBuyerId" },
  { method: "GET", path: "/my/orders/selling/by_uuid/{uuid}", operationId: "getMyOrdersSellingByUuidUuid" },
  { method: "GET", path: "/my/orders/selling/unpaid", operationId: "getMyOrdersSellingUnpaid" },
  { method: "GET", path: "/my/orders/selling/{id}", operationId: "getMyOrdersSellingId" },
  { method: "POST", path: "/my/orders/selling/{id}/mark_picked_up", operationId: "postMyOrdersSellingIdMarkPickedUp" },
  { method: "POST", path: "/my/orders/selling/{id}/ship", operationId: "postMyOrdersSellingIdShip" },
  { method: "POST", path: "/my/orders/selling/{order_id}/refund_requests", operationId: "postMyOrdersSellingOrderIdRefundRequests" },
  { method: "GET", path: "/my/payments/selling", operationId: "getMyPaymentsSelling" },
  { method: "GET", path: "/my/payments/selling/{id}", operationId: "getMyPaymentsSellingId" },
  { method: "GET", path: "/my/payouts", operationId: "getMyPayouts" },
  { method: "GET", path: "/my/payouts/{id}/line_items", operationId: "getMyPayoutsIdLineItems" },
  { method: "GET", path: "/my/refund_requests/selling", operationId: "getMyRefundRequestsSelling" },
  { method: "PUT", path: "/my/refund_requests/selling/{id}", operationId: "putMyRefundRequestsSellingId" },
  { method: "GET", path: "/my/viewed_listings", operationId: "getMyViewedListings" },
  { method: "GET", path: "/my/wishlist", operationId: "getMyWishlist" },
  { method: "DELETE", path: "/my/wishlist/{id}", operationId: "deleteMyWishlistId" },
  { method: "PUT", path: "/my/wishlist/{id}", operationId: "putMyWishlistId" },
  { method: "GET", path: "/orders/{order_id}/feedback/buyer", operationId: "getOrdersOrderIdFeedbackBuyer" },
  { method: "POST", path: "/orders/{order_id}/feedback/buyer", operationId: "postOrdersOrderIdFeedbackBuyer" },
  { method: "GET", path: "/orders/{order_id}/feedback/seller", operationId: "getOrdersOrderIdFeedbackSeller" },
  { method: "POST", path: "/orders/{order_id}/feedback/seller", operationId: "postOrdersOrderIdFeedbackSeller" },
  { method: "GET", path: "/payment_methods", operationId: "getPaymentMethods" },
  { method: "GET", path: "/priceguide/{id}/transactions/summary", operationId: "getPriceguideIdTransactionsSummary" },
  { method: "GET", path: "/products/reviews/{id}", operationId: "getProductsReviewsId" },
  { method: "PUT", path: "/products/reviews/{id}", operationId: "putProductsReviewsId" },
  { method: "GET", path: "/products/{slug}/reviews", operationId: "getProductsSlugReviews" },
  { method: "POST", path: "/products/{slug}/reviews", operationId: "postProductsSlugReviews" },
  { method: "GET", path: "/sales/reverb", operationId: "getSalesReverb" },
  { method: "GET", path: "/sales/seller", operationId: "getSalesSeller" },
  { method: "DELETE", path: "/sales/{sale_id}/listings", operationId: "deleteSalesSaleIdListings" },
  { method: "POST", path: "/sales/{sale_id}/listings", operationId: "postSalesSaleIdListings" },
  { method: "GET", path: "/sales/{slug}", operationId: "getSalesSlug" },
  { method: "GET", path: "/shipping/providers", operationId: "getShippingProviders" },
  { method: "GET", path: "/shipping/regions", operationId: "getShippingRegions" },
  { method: "GET", path: "/shop", operationId: "getShop" },
  { method: "PUT", path: "/shop", operationId: "putShop" },
  { method: "GET", path: "/shop/listing_conditions", operationId: "getShopListingConditions" },
  { method: "GET", path: "/shop/payment_methods", operationId: "getShopPaymentMethods" },
  { method: "DELETE", path: "/shop/vacation", operationId: "deleteShopVacation" },
  { method: "GET", path: "/shop/vacation", operationId: "getShopVacation" },
  { method: "POST", path: "/shop/vacation", operationId: "postShopVacation" },
  { method: "GET", path: "/shops/{id}/storefronts", operationId: "getShopsIdStorefronts" },
  { method: "GET", path: "/shops/{shop_id}/shipping_profiles", operationId: "getShopsShopIdShippingProfiles" },
  { method: "GET", path: "/shops/{slug}", operationId: "getShopsSlug" },
  { method: "GET", path: "/shops/{slug}/feedback", operationId: "getShopsSlugFeedback" },
  { method: "GET", path: "/shops/{slug}/feedback/buyer", operationId: "getShopsSlugFeedbackBuyer" },
  { method: "GET", path: "/shops/{slug}/feedback/seller", operationId: "getShopsSlugFeedbackSeller" },
  { method: "GET", path: "/wants", operationId: "getWants" },
  { method: "DELETE", path: "/wants/{id}", operationId: "deleteWantsId" },
  { method: "PUT", path: "/wants/{id}", operationId: "putWantsId" },
  { method: "GET", path: "/webhooks/registrations", operationId: "getWebhooksRegistrations" },
  { method: "POST", path: "/webhooks/registrations", operationId: "postWebhooksRegistrations" },
  { method: "DELETE", path: "/webhooks/registrations/{id}", operationId: "deleteWebhooksRegistrationsId" },
  { method: "GET", path: "/webhooks/registrations/{id}", operationId: "getWebhooksRegistrationsId" },
];

/** Look up one endpoint by its `operationId`. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/**
 * Typed client for the Reverb API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.REVERB_TOKEN });
 * const listing = await client.get("/listings/{slug}", { path: { slug: "fender-strat" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = new URL(this.baseUrl).origin;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (query) {
      const params = toSearchParams(query);
      params.forEach((value, key) => {
        url.searchParams.set(key, value);
      });
    }
    return url;
  }

  /** Invoke an endpoint by `operationId`, using its method and path template. */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** `GET` a path template with optional path/query parameters. */
  get<T = unknown>(path: string, options: Omit<CallOptions, "body"> = {}): Promise<T> {
    return this.request<T>("GET", path, options);
  }

  /** `POST` a path template with an optional JSON body. */
  post<T = unknown>(path: string, options: CallOptions = {}): Promise<T> {
    return this.request<T>("POST", path, options);
  }

  /** `PUT` a path template with an optional JSON body. */
  put<T = unknown>(path: string, options: CallOptions = {}): Promise<T> {
    return this.request<T>("PUT", path, options);
  }

  /** `PATCH` a path template with an optional JSON body. */
  patch<T = unknown>(path: string, options: CallOptions = {}): Promise<T> {
    return this.request<T>("PATCH", path, options);
  }

  /** `DELETE` a path template with optional path/query parameters. */
  delete<T = unknown>(path: string, options: Omit<CallOptions, "body"> = {}): Promise<T> {
    return this.request<T>("DELETE", path, options);
  }

  /** Execute one HTTP request against the API with retries and timeouts. */
  async request<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const path = fillPathTemplate(pathTemplate, options.path ?? {});
    const url = this.buildUrl(path, options.query);
    const upperMethod = method.toUpperCase();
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body,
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
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${path}`);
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
