/**
 * Zero-dependency TypeScript SDK for the API2Cart API
 * (`apisguru-apis-api2cart.com-1.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type EndpointRow = readonly [method: string, path: string, operationId: string];

const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["POST", "/account.cart.add.json", "AccountCartAdd"],
  ["GET", "/account.cart.list.json", "AccountCartList"],
  ["PUT", "/account.config.update.json", "AccountConfigUpdate"],
  ["GET", "/account.failed_webhooks.json", "AccountFailedWebhooks"],
  ["GET", "/account.supported_platforms.json", "AccountSupportedPlatforms"],
  ["POST", "/attribute.add.json", "AttributeAdd"],
  ["POST", "/attribute.assign.group.json", "AttributeAssignGroup"],
  ["POST", "/attribute.assign.set.json", "AttributeAssignSet"],
  ["GET", "/attribute.attributeset.list.json", "AttributeAttributesetList"],
  ["GET", "/attribute.count.json", "AttributeCount"],
  ["DELETE", "/attribute.delete.json", "AttributeDelete"],
  ["GET", "/attribute.group.list.json", "AttributeGroupList"],
  ["GET", "/attribute.info.json", "AttributeInfo"],
  ["GET", "/attribute.list.json", "AttributeList"],
  ["GET", "/attribute.type.list.json", "AttributeTypeList"],
  ["POST", "/attribute.unassign.group.json", "AttributeUnassignGroup"],
  ["POST", "/attribute.unassign.set.json", "AttributeUnassignSet"],
  ["POST", "/attribute.update.json", "AttributeUpdate"],
  ["GET", "/basket.info.json", "BasketInfo"],
  ["POST", "/basket.item.add.json", "BasketItemAdd"],
  ["POST", "/basket.live_shipping_service.create.json", "BasketLiveShippingServiceCreate"],
  ["DELETE", "/basket.live_shipping_service.delete.json", "BasketLiveShippingServiceDelete"],
  ["GET", "/basket.live_shipping_service.list.json", "BasketLiveShippingServiceList"],
  ["POST", "/bridge.delete.json", "BridgeDelete"],
  ["GET", "/bridge.download.file", "BridgeDownload"],
  ["POST", "/bridge.update.json", "BridgeUpdate"],
  ["GET", "/cart.bridge.json", "CartBridge"],
  ["GET", "/cart.catalog_price_rules.count.json", "CartCatalogPriceRulesCount"],
  ["GET", "/cart.catalog_price_rules.list.json", "CartCatalogPriceRulesList"],
  ["POST", "/cart.clear_cache.json", "CartClearCache"],
  ["GET", "/cart.config.json", "CartConfig"],
  ["PUT", "/cart.config.update.json", "CartConfigUpdate"],
  ["POST", "/cart.coupon.add.json", "CartCouponAdd"],
  ["POST", "/cart.coupon.condition.add.json", "CartCouponConditionAdd"],
  ["GET", "/cart.coupon.count.json", "CartCouponCount"],
  ["DELETE", "/cart.coupon.delete.json", "CartCouponDelete"],
  ["GET", "/cart.coupon.list.json", "CartCouponList"],
  ["POST", "/cart.create.json", "CartCreate"],
  ["DELETE", "/cart.delete.json", "CartDelete"],
  ["GET", "/cart.disconnect.json", "CartDisconnect"],
  ["POST", "/cart.giftcard.add.json", "CartGiftcardAdd"],
  ["GET", "/cart.giftcard.count.json", "CartGiftcardCount"],
  ["GET", "/cart.giftcard.list.json", "CartGiftcardList"],
  ["GET", "/cart.info.json", "CartInfo"],
  ["GET", "/cart.list.json", "CartList"],
  ["GET", "/cart.meta_data.list.json", "CartMetaDataList"],
  ["POST", "/cart.meta_data.set.json", "CartMetaDataSet"],
  ["DELETE", "/cart.meta_data.unset.json", "CartMetaDataUnset"],
  ["GET", "/cart.methods.json", "CartMethods"],
  ["GET", "/cart.plugin.list.json", "CartPluginList"],
  ["POST", "/cart.script.add.json", "CartScriptAdd"],
  ["DELETE", "/cart.script.delete.json", "CartScriptDelete"],
  ["GET", "/cart.script.list.json", "CartScriptList"],
  ["GET", "/cart.shipping_zones.list.json", "CartShippingZonesList"],
  ["GET", "/cart.validate.json", "CartValidate"],
  ["POST", "/category.add.json", "CategoryAdd"],
  ["POST", "/category.assign.json", "CategoryAssign"],
  ["GET", "/category.count.json", "CategoryCount"],
  ["DELETE", "/category.delete.json", "CategoryDelete"],
  ["GET", "/category.find.json", "CategoryFind"],
  ["POST", "/category.image.add.json", "CategoryImageAdd"],
  ["DELETE", "/category.image.delete.json", "CategoryImageDelete"],
  ["GET", "/category.info.json", "CategoryInfo"],
  ["GET", "/category.list.json", "CategoryList"],
  ["POST", "/category.unassign.json", "CategoryUnassign"],
  ["PUT", "/category.update.json", "CategoryUpdate"],
  ["POST", "/customer.add.json", "CustomerAdd"],
  ["GET", "/customer.attribute.list.json", "CustomerAttributeList"],
  ["GET", "/customer.count.json", "CustomerCount"],
  ["GET", "/customer.find.json", "CustomerFind"],
  ["POST", "/customer.group.add.json", "CustomerGroupAdd"],
  ["GET", "/customer.group.list.json", "CustomerGroupList"],
  ["GET", "/customer.info.json", "CustomerInfo"],
  ["GET", "/customer.list.json", "CustomerList"],
  ["PUT", "/customer.update.json", "CustomerUpdate"],
  ["GET", "/customer.wishlist.list.json", "CustomerWishlistList"],
  ["GET", "/order.abandoned.list.json", "OrderAbandonedList"],
  ["POST", "/order.add.json", "OrderAdd"],
  ["GET", "/order.count.json", "OrderCount"],
  ["GET", "/order.financial_status.list.json", "OrderFinancialStatusList"],
  ["GET", "/order.find.json", "OrderFind"],
  ["GET", "/order.fulfillment_status.list.json", "OrderFulfillmentStatusList"],
  ["GET", "/order.info.json", "OrderInfo"],
  ["GET", "/order.list.json", "OrderList"],
  ["POST", "/order.preestimate_shipping.list.json", "OrderPreestimateShippingList"],
  ["POST", "/order.refund.add.json", "OrderRefundAdd"],
  ["POST", "/order.shipment.add.json", "OrderShipmentAdd"],
  ["DELETE", "/order.shipment.delete.json", "OrderShipmentDelete"],
  ["GET", "/order.shipment.info.json", "OrderShipmentInfo"],
  ["GET", "/order.shipment.list.json", "OrderShipmentList"],
  ["POST", "/order.shipment.tracking.add.json", "OrderShipmentTrackingAdd"],
  ["PUT", "/order.shipment.update.json", "OrderShipmentUpdate"],
  ["GET", "/order.status.list.json", "OrderStatusList"],
  ["GET", "/order.transaction.list.json", "OrderTransactionList"],
  ["PUT", "/order.update.json", "OrderUpdate"],
  ["POST", "/product.add.json", "ProductAdd"],
  ["GET", "/product.attribute.list.json", "ProductAttributeList"],
  ["POST", "/product.attribute.value.set.json", "ProductAttributeValueSet"],
  ["POST", "/product.attribute.value.unset.json", "ProductAttributeValueUnset"],
  ["GET", "/product.brand.list.json", "ProductBrandList"],
  ["GET", "/product.child_item.find.json", "ProductChildItemFind"],
  ["GET", "/product.child_item.info.json", "ProductChildItemInfo"],
  ["GET", "/product.child_item.list.json", "ProductChildItemList"],
  ["GET", "/product.count.json", "ProductCount"],
  ["POST", "/product.currency.add.json", "ProductCurrencyAdd"],
  ["GET", "/product.currency.list.json", "ProductCurrencyList"],
  ["DELETE", "/product.delete.json", "ProductDelete"],
  ["GET", "/product.fields.json", "ProductFields"],
  ["GET", "/product.find.json", "ProductFind"],
  ["POST", "/product.image.add.json", "ProductImageAdd"],
  ["DELETE", "/product.image.delete.json", "ProductImageDelete"],
  ["PUT", "/product.image.update.json", "ProductImageUpdate"],
  ["GET", "/product.info.json", "ProductInfo"],
  ["GET", "/product.list.json", "ProductList"],
  ["POST", "/product.manufacturer.add.json", "ProductManufacturerAdd"],
  ["POST", "/product.option.add.json", "ProductOptionAdd"],
  ["POST", "/product.option.assign.json", "ProductOptionAssign"],
  ["GET", "/product.option.list.json", "ProductOptionList"],
  ["POST", "/product.option.value.add.json", "ProductOptionValueAdd"],
  ["POST", "/product.option.value.assign.json", "ProductOptionValueAssign"],
  ["PUT", "/product.option.value.update.json", "ProductOptionValueUpdate"],
  ["POST", "/product.price.add.json", "ProductPriceAdd"],
  ["DELETE", "/product.price.delete.json", "ProductPriceDelete"],
  ["PUT", "/product.price.update.json", "ProductPriceUpdate"],
  ["GET", "/product.review.list.json", "ProductReviewList"],
  ["POST", "/product.store.assign.json", "ProductStoreAssign"],
  ["POST", "/product.tax.add.json", "ProductTaxAdd"],
  ["PUT", "/product.update.json", "ProductUpdate"],
  ["POST", "/product.variant.add.json", "ProductVariantAdd"],
  ["GET", "/product.variant.count.json", "ProductVariantCount"],
  ["DELETE", "/product.variant.delete.json", "ProductVariantDelete"],
  ["POST", "/product.variant.image.add.json", "ProductVariantImageAdd"],
  ["DELETE", "/product.variant.image.delete.json", "ProductVariantImageDelete"],
  ["GET", "/product.variant.info.json", "ProductVariantInfo"],
  ["GET", "/product.variant.list.json", "ProductVariantList"],
  ["POST", "/product.variant.price.add.json", "ProductVariantPriceAdd"],
  ["DELETE", "/product.variant.price.delete.json", "ProductVariantPriceDelete"],
  ["PUT", "/product.variant.price.update.json", "ProductVariantPriceUpdate"],
  ["PUT", "/product.variant.update.json", "ProductVariantUpdate"],
  ["GET", "/subscriber.list.json", "SubscriberList"],
  ["GET", "/tax.class.info.json", "TaxClassInfo"],
  ["GET", "/webhook.count.json", "WebhookCount"],
  ["POST", "/webhook.create.json", "WebhookCreate"],
  ["DELETE", "/webhook.delete.json", "WebhookDelete"],
  ["GET", "/webhook.events.json", "WebhookEvents"],
  ["GET", "/webhook.list.json", "WebhookList"],
  ["PUT", "/webhook.update.json", "WebhookUpdate"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Operation ids exposed by this SDK. */
export type OperationId = (typeof ENDPOINT_ROWS)[number][2];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Query string map. */
export type QueryParams = Record<string, QueryValue>;

/** Per-call options accepted by {@link OrchidClient.request}. */
export interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `api_key` query parameter. */
  apiKey?: string;
  /** Store key sent as the `store_key` query parameter. */
  storeKey?: string;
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

const DEFAULT_BASE_URL = "https://api.api2cart.com/v1.1";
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
 * Typed client for the API2Cart API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const carts = await client.call("AccountCartList");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly storeKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.storeKey = options.storeKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up an operation by its OpenAPI operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    return url;
  }

  /** Execute an operation by its OpenAPI operation id. */
  async call<T = unknown>(operationId: OperationId, options: RequestOptions = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Execute an arbitrary HTTP request against the API root. */
  async request<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const query: QueryParams = { ...options.query };
    if (this.apiKey !== undefined && query["api_key"] === undefined) {
      query["api_key"] = this.apiKey;
    }
    if (this.storeKey !== undefined && query["store_key"] === undefined) {
      query["store_key"] = this.storeKey;
    }
    const url = this.buildUrl(path, query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (options.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD") {
          payload = JSON.stringify(options.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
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
