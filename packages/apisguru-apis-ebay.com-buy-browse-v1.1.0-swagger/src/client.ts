/**
 * Zero-dependency TypeScript SDK for the eBay Browse API
 * (`apisguru-apis-ebay.com-buy-browse-v1.1.0-swagger`).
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
  { method: "GET", path: "/item/", operationId: "getItems" },
  { method: "GET", path: "/item/get_item_by_legacy_id", operationId: "getItemByLegacyId" },
  { method: "GET", path: "/item/get_items_by_item_group", operationId: "getItemsByItemGroup" },
  { method: "GET", path: "/item/{item_id}", operationId: "getItem" },
  { method: "POST", path: "/item/{item_id}/check_compatibility", operationId: "checkCompatibility" },
  { method: "GET", path: "/item_summary/search", operationId: "search" },
  { method: "POST", path: "/item_summary/search_by_image", operationId: "searchByImage" },
  { method: "GET", path: "/shopping_cart/", operationId: "getShoppingCart" },
  { method: "POST", path: "/shopping_cart/add_item", operationId: "addItem" },
  { method: "POST", path: "/shopping_cart/remove_item", operationId: "removeItem" },
  { method: "POST", path: "/shopping_cart/update_quantity", operationId: "updateQuantity" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type that defines the monetary value and currency of a price. */
export interface Amount {
  readonly currency?: string;
  readonly value?: string;
}

/** A monetary value with an optional pre-conversion amount. */
export interface ConvertedAmount {
  readonly convertedFromCurrency?: string;
  readonly convertedFromValue?: string;
  readonly currency?: string;
  readonly value?: string;
}

/** Details of an image, such as its URL and size. */
export interface Image {
  readonly imageUrl?: string;
  readonly height?: number;
  readonly width?: number;
}

/** A name/value pair describing an error condition. */
export interface ErrorParameter {
  readonly name?: string;
  readonly value?: string;
}

/** The type that defines the fields that can be returned in an error. */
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

/** Basic seller information returned by item_summary calls. */
export interface Seller {
  readonly feedbackPercentage?: string;
  readonly feedbackScore?: number;
  readonly sellerAccountType?: string;
  readonly username?: string;
}

/** Summary details of a specific item. */
export interface ItemSummary {
  readonly additionalImages?: readonly Image[];
  readonly bidCount?: number;
  readonly buyingOptions?: readonly string[];
  readonly condition?: string;
  readonly conditionId?: string;
  readonly epid?: string;
  readonly image?: Image;
  readonly itemAffiliateWebUrl?: string;
  readonly itemGroupHref?: string;
  readonly itemGroupType?: string;
  readonly itemHref?: string;
  readonly itemId?: string;
  readonly itemWebUrl?: string;
  readonly legacyItemId?: string;
  readonly price?: ConvertedAmount;
  readonly seller?: Seller;
  readonly shortDescription?: string;
  readonly thumbnailImages?: readonly Image[];
  readonly title?: string;
  readonly unitPrice?: ConvertedAmount;
  readonly unitPricingMeasure?: string;
}

/** A refinement distribution entry used to build search histograms. */
export interface RefinementEntry {
  readonly matchCount?: number;
  readonly refinementHref?: string;
  readonly categoryId?: string;
  readonly categoryName?: string;
  readonly condition?: string;
  readonly conditionId?: string;
  readonly buyingOption?: string;
  readonly localizedAspectName?: string;
  readonly localizedAspectValue?: string;
}

/** The refinements container of a search response. */
export interface Refinement {
  readonly dominantCategoryId?: string;
  readonly aspectDistributions?: readonly RefinementEntry[];
  readonly buyingOptionDistributions?: readonly RefinementEntry[];
  readonly categoryDistributions?: readonly RefinementEntry[];
  readonly conditionDistributions?: readonly RefinementEntry[];
}

/** A paginated search result set. */
export interface SearchPagedCollection {
  readonly href?: string;
  readonly itemSummaries?: readonly ItemSummary[];
  readonly limit?: number;
  readonly next?: string;
  readonly offset?: number;
  readonly prev?: string;
  readonly refinement?: Refinement;
  readonly total?: number;
  readonly warnings?: readonly ErrorInfo[];
}

/** Detailed information about an item. */
export interface Item {
  readonly additionalImages?: readonly Image[];
  readonly bidCount?: number;
  readonly buyingOptions?: readonly string[];
  readonly categoryId?: string;
  readonly categoryPath?: string;
  readonly condition?: string;
  readonly conditionId?: string;
  readonly description?: string;
  readonly epid?: string;
  readonly image?: Image;
  readonly itemAffiliateWebUrl?: string;
  readonly itemEndDate?: string;
  readonly itemId?: string;
  readonly itemWebUrl?: string;
  readonly legacyItemId?: string;
  readonly price?: ConvertedAmount;
  readonly seller?: Seller;
  readonly shortDescription?: string;
  readonly title?: string;
  readonly unitPrice?: ConvertedAmount;
  readonly warnings?: readonly ErrorInfo[];
}

/** Container for a list of items. */
export interface Items {
  readonly items?: readonly Item[];
  readonly total?: number;
  readonly warnings?: readonly ErrorInfo[];
}

/** A shared item description and the item IDs that use it. */
export interface CommonDescriptions {
  readonly description?: string;
  readonly itemIds?: readonly string[];
}

/** An item group with all of its variation details. */
export interface ItemGroup {
  readonly commonDescriptions?: readonly CommonDescriptions[];
  readonly items?: readonly Item[];
  readonly warnings?: readonly ErrorInfo[];
}

/** An item in a shopping cart. */
export interface CartItem {
  readonly cartItemId?: string;
  readonly itemId?: string;
  readonly itemWebUrl?: string;
  readonly title?: string;
  readonly quantity?: number;
  readonly image?: Image;
  readonly price?: Amount;
  readonly cartItemSubtotal?: Amount;
}

/** The member's eBay cart contents. */
export interface RemoteShopcartResponse {
  readonly cartItems?: readonly CartItem[];
  readonly cartSubtotal?: Amount;
  readonly cartWebUrl?: string;
  readonly unavailableCartItems?: readonly CartItem[];
  readonly warnings?: readonly ErrorInfo[];
}

/** A product attribute name/value pair. */
export interface AttributeNameValue {
  readonly name?: string;
  readonly value?: string;
}

/** Payload used by the check_compatibility call. */
export interface CompatibilityPayload {
  readonly compatibilityProperties?: readonly AttributeNameValue[];
}

/** Result of a compatibility check. */
export interface CompatibilityResponse {
  readonly compatibilityStatus?: string;
  readonly warnings?: readonly ErrorInfo[];
}

/** Request body for add_item. */
export interface AddCartItemInput {
  readonly itemId?: string;
  readonly quantity?: number;
}

/** Request body for remove_item. */
export interface RemoveCartItemInput {
  readonly cartItemId?: string;
}

/** Request body for update_quantity. */
export interface UpdateCartItemInput {
  readonly cartItemId?: string;
  readonly quantity?: number;
}

/** Request body for search_by_image. */
export interface SearchByImageRequest {
  readonly image?: string;
}

/** URI parameters of `GET /item/`. */
export type GetItemsParams = {
  item_ids?: string;
  item_group_ids?: string;
};

/** URI parameters of `GET /item/get_item_by_legacy_id`. */
export type GetItemByLegacyIdParams = {
  legacy_item_id: string;
  fieldgroups?: string;
  legacy_variation_id?: string;
  legacy_variation_sku?: string;
};

/** URI parameters of `GET /item/get_items_by_item_group`. */
export type GetItemsByItemGroupParams = {
  item_group_id: string;
};

/** URI parameters of `GET /item/{item_id}`. */
export type GetItemParams = {
  fieldgroups?: string;
};

/** URI parameters of `GET /item_summary/search`. */
export type SearchParams = {
  aspect_filter?: string;
  auto_correct?: string;
  category_ids?: string;
  charity_ids?: string;
  compatibility_filter?: string;
  epid?: string;
  fieldgroups?: string;
  filter?: string;
  gtin?: string;
  limit?: string;
  offset?: string;
  q?: string;
  sort?: string;
};

/** URI parameters of `POST /item_summary/search_by_image`. */
export type SearchByImageParams = {
  aspect_filter?: string;
  category_ids?: string;
  charity_ids?: string;
  fieldgroups?: string;
  filter?: string;
  limit?: string;
  offset?: string;
  sort?: string;
};

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 access token sent as `Authorization: Bearer <token>`. */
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
  /** Overrides the client timeout for this call only. */
  readonly timeoutMs?: number;
}

/** Internal per-request shape accepted by {@link OrchidClient.request}. */
export interface CallOptions extends RequestOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://api.ebay.com/buy/browse/v1";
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

function segment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for the eBay Browse API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.EBAY_TOKEN });
 * const page = await client.search({ q: "drone" });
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

  /** `GET /item/` — details of specific items or item groups. */
  async getItems(params: GetItemsParams = {}, options: RequestOptions = {}): Promise<Items> {
    return this.request<Items>("GET", "/item/", { query: params, ...options });
  }

  /** `GET /item/get_item_by_legacy_id` — item details from a legacy item ID. */
  async getItemByLegacyId(
    params: GetItemByLegacyIdParams,
    options: RequestOptions = {}
  ): Promise<Item> {
    return this.request<Item>("GET", "/item/get_item_by_legacy_id", { query: params, ...options });
  }

  /** `GET /item/get_items_by_item_group` — every variation of an item group. */
  async getItemsByItemGroup(
    params: GetItemsByItemGroupParams,
    options: RequestOptions = {}
  ): Promise<ItemGroup> {
    return this.request<ItemGroup>("GET", "/item/get_items_by_item_group", {
      query: params,
      ...options,
    });
  }

  /** `GET /item/{item_id}` — full details of a single item. */
  async getItem(itemId: string, params: GetItemParams = {}, options: RequestOptions = {}): Promise<Item> {
    return this.request<Item>("GET", `/item/${segment(itemId)}`, { query: params, ...options });
  }

  /** `POST /item/{item_id}/check_compatibility` — fitment check for a part. */
  async checkCompatibility(
    itemId: string,
    payload: CompatibilityPayload,
    marketplaceId?: string,
    options: RequestOptions = {}
  ): Promise<CompatibilityResponse> {
    const headers: Record<string, string> =
      marketplaceId === undefined ? {} : { "X-EBAY-C-MARKETPLACE-ID": marketplaceId };
    return this.request<CompatibilityResponse>(
      "POST",
      `/item/${segment(itemId)}/check_compatibility`,
      { body: payload, headers, ...options }
    );
  }

  /** `GET /item_summary/search` — search item summaries by keyword and filters. */
  async search(params: SearchParams = {}, options: RequestOptions = {}): Promise<SearchPagedCollection> {
    return this.request<SearchPagedCollection>("GET", "/item_summary/search", {
      query: params,
      ...options,
    });
  }

  /** `POST /item_summary/search_by_image` — search item summaries by image. */
  async searchByImage(
    payload: SearchByImageRequest,
    params: SearchByImageParams = {},
    options: RequestOptions = {}
  ): Promise<SearchPagedCollection> {
    return this.request<SearchPagedCollection>("POST", "/item_summary/search_by_image", {
      query: params,
      body: payload,
      ...options,
    });
  }

  /** `GET /shopping_cart/` — the member's cart contents (204 when empty). */
  async getShoppingCart(options: RequestOptions = {}): Promise<RemoteShopcartResponse | undefined> {
    return this.request<RemoteShopcartResponse | undefined>("GET", "/shopping_cart/", options);
  }

  /** `POST /shopping_cart/add_item` — add an item to the cart. */
  async addItem(
    payload: AddCartItemInput,
    options: RequestOptions = {}
  ): Promise<RemoteShopcartResponse | undefined> {
    return this.request<RemoteShopcartResponse | undefined>("POST", "/shopping_cart/add_item", {
      body: payload,
      ...options,
    });
  }

  /** `POST /shopping_cart/remove_item` — remove an item from the cart. */
  async removeItem(
    payload: RemoveCartItemInput,
    options: RequestOptions = {}
  ): Promise<RemoteShopcartResponse | undefined> {
    return this.request<RemoteShopcartResponse | undefined>("POST", "/shopping_cart/remove_item", {
      body: payload,
      ...options,
    });
  }

  /** `POST /shopping_cart/update_quantity` — change the quantity of a cart item. */
  async updateQuantity(
    payload: UpdateCartItemInput,
    options: RequestOptions = {}
  ): Promise<RemoteShopcartResponse> {
    return this.request<RemoteShopcartResponse>("POST", "/shopping_cart/update_quantity", {
      body: payload,
      ...options,
    });
  }

  /** Execute a request against a known endpoint path with retries and timeouts. */
  async request<T>(method: string, path: string, call: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, call.query);
    const timeout = call.timeoutMs ?? this.timeoutMs;
    const payload = call.body === undefined ? undefined : JSON.stringify(call.body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        call.signal?.removeEventListener("abort", forwardAbort);
      }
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
