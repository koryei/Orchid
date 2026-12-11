/**
 * Shared types for the Billbee API v1 zero-dependency SDK.
 *
 * The Billbee REST API documents 76 `(METHOD, path)` operations; every request
 * body and response payload is JSON, so the models below stay structural while
 * query and path parameters are fully typed.
 */

/** JSON primitives and containers accepted or returned by the Billbee API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Free-form JSON object used for Billbee request bodies and responses. */
export type JsonObject = Record<string, unknown>;

/** Allowed value of a single query string parameter. */
export type QueryValue = string | number | boolean | undefined | ReadonlyArray<string | number>;

/** A single query string parameter map. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameter values interpolated into a templated path. */
export type PathParams = Record<string, string | number | boolean>;

/** Options accepted by {@link BillbeeClient.request}. */
export type RequestOptions = {
  /** Values for `{placeholder}` segments of the path template. */
  pathParams?: PathParams;
  /** Query string parameters; arrays are appended once per element. */
  query?: QueryParams;
  /** Request body, serialized as JSON unless it is already a string. */
  body?: unknown;
  /** Extra headers merged into the request. */
  headers?: Record<string, string>;
  /** Optional caller supplied abort signal. */
  signal?: AbortSignal;
};

/**
 * Auth refresh hook. Called at most once per client for all concurrent 401
 * responses; returning a string replaces the API key.
 */
export type AuthRefreshHook = () => Promise<string | void> | string | void;

/** Construction options for {@link BillbeeClient}. */
export type BillbeeClientOptions = {
  /** API root, defaults to `https://api.billbee.io`. */
  baseUrl?: string;
  /** Billbee API key sent as `X-Billbee-Api-Key`. */
  apiKey?: string;
  /** Billbee user name or email used for HTTP basic auth. */
  username?: string;
  /** Billbee API password used for HTTP basic auth. */
  password?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 100. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
  /** Optional single-flight credential refresh hook invoked on a 401 response. */
  refreshAuth?: AuthRefreshHook;
};

/** A single OpenAPI operation exposed by this SDK. */
export type SdkEndpoint = {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

/** Common paging parameters supported by the Billbee list endpoints. */
export type Paging = {
  /** The current page to request starting with 1. */
  page?: number;
  /** The page size for the result list, between 1 and 250. */
  pageSize?: number;
};

/** Query parameters of `GET /api/v1/events`. */
export type EventsQuery = {
  minDate?: string;
  maxDate?: string;
  page?: number;
  pageSize?: number;
  typeId?: ReadonlyArray<number>;
  orderId?: number;
};

/** Query parameters of `GET /api/v1/orders`. */
export type OrdersQuery = {
  minOrderDate?: string;
  maxOrderDate?: string;
  page?: number;
  pageSize?: number;
  shopId?: ReadonlyArray<number>;
  orderStateId?: ReadonlyArray<number>;
  tag?: ReadonlyArray<string>;
  minimumBillBeeOrderId?: number;
  modifiedAtMin?: string;
  modifiedAtMax?: string;
  articleTitleSource?: number;
  excludeTags?: boolean;
};

/** Query parameters of `GET /api/v1/orders/invoices`. */
export type InvoiceListQuery = {
  minInvoiceDate?: string;
  maxInvoiceDate?: string;
  page?: number;
  pageSize?: number;
  shopId?: ReadonlyArray<number>;
  orderStateId?: ReadonlyArray<number>;
  tag?: ReadonlyArray<string>;
  minPayDate?: string;
  maxPayDate?: string;
  includePositions?: boolean;
  excludeTags?: boolean;
};

/** Query parameters of `GET /api/v1/products`. */
export type ProductsQuery = {
  page?: number;
  pageSize?: number;
  minCreatedAt?: string;
  minimumBillBeeArticleId?: number;
  maximumBillBeeArticleId?: number;
};

/** Query parameters of `GET /api/v1/shipment/shipments`. */
export type ShipmentsQuery = {
  page?: number;
  pageSize?: number;
  createdAtMin?: string;
  createdAtMax?: string;
  orderId?: number;
  minimumShipmentId?: number;
  shippingProviderId?: number;
};

/** Query parameters of `GET /api/v1/products/reservedamount`. */
export type ReservedAmountQuery = {
  /** The id or the sku of the article to query. */
  id: string;
  /** Either `id` or `sku` to specify the meaning of the id parameter. */
  lookupBy?: string;
  /** Optional stock id when the multi stock feature is enabled. */
  stockId?: number;
};
