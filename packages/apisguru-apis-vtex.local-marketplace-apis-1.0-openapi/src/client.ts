/**
 * Zero-dependency TypeScript SDK for the VTEX Marketplace API
 * (`apisguru-apis-vtex.local-marketplace-apis-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every user supplied value crosses the guards in `./security`: path
 * parameters cannot traverse, hosts cannot be overridden, header values
 * cannot carry CRLF, bodies cannot pollute prototypes and secrets are never
 * echoed back inside an error message.
 */
import {
  assertNoCredentials,
  assertSafeHostSegment,
  assertSafeJson,
  assertSafePath,
  assertSafePathParam,
  parseBaseUrl,
  redactSecrets,
  safeMerge,
  safeStringifyBody,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/notificator/{sellerId}/changenotification/{skuId}/inventory", operationId: "InventoryNotification" },
  { method: "POST", path: "/notificator/{sellerId}/changenotification/{skuId}/price", operationId: "PriceNotification" },
  { method: "GET", path: "/offer-manager/pvt/offers", operationId: "Getofferslist" },
  { method: "GET", path: "/offer-manager/pvt/product/{productId}", operationId: "GetProductoffers" },
  { method: "GET", path: "/offer-manager/pvt/product/{productId}/sku/{skuId}", operationId: "GetSKUoffers" },
  { method: "GET", path: "/seller-register/pvt/seller-leads", operationId: "ListSellerLeads" },
  { method: "POST", path: "/seller-register/pvt/seller-leads", operationId: "CreateSellerLead" },
  { method: "DELETE", path: "/seller-register/pvt/seller-leads/{sellerLeadId}", operationId: "RemoveSellerLead" },
  { method: "GET", path: "/seller-register/pvt/seller-leads/{sellerLeadId}", operationId: "RetrieveSellerLead" },
  { method: "PUT", path: "/seller-register/pvt/seller-leads/{sellerLeadId}", operationId: "AcceptSellerLead" },
  { method: "PUT", path: "/seller-register/pvt/seller-leads/{sellerLeadId}/seller", operationId: "CreateSellerFromSellerLead" },
  { method: "PUT", path: "/seller-register/pvt/seller-leads/{sellerLeadId}/status", operationId: "ResendSellerLeadRequest" },
  { method: "GET", path: "/seller-register/pvt/sellers", operationId: "GetListSellers" },
  { method: "POST", path: "/seller-register/pvt/sellers", operationId: "UpsertSellerRequest" },
  { method: "GET", path: "/seller-register/pvt/sellers/{sellerId}", operationId: "GetRetrieveSeller" },
  { method: "PATCH", path: "/seller-register/pvt/sellers/{sellerId}", operationId: "UpdateSeller" },
  { method: "GET", path: "/seller-register/pvt/sellers/{sellerId}/commissions", operationId: "ListSellerCommissions" },
  { method: "PUT", path: "/seller-register/pvt/sellers/{sellerId}/commissions/categories", operationId: "BulkUpsertSellerCommissions" },
  { method: "DELETE", path: "/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}", operationId: "RemoveSellerCommissions" },
  { method: "GET", path: "/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}", operationId: "RetrieveSellerCommissions" },
  { method: "PUT", path: "/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}", operationId: "UpsertSellerCommissions" },
  { method: "GET", path: "/seller-register/pvt/sellers/{sellerId}/sales-channel/mapping", operationId: "RetrieveMapping" },
  { method: "PUT", path: "/seller-register/pvt/sellers/{sellerId}/sales-channel/mapping", operationId: "UpsertMapping" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Recursive JSON value used for undocumented response bodies. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Cancels the in-flight request (and any retry wait). */
  readonly signal?: AbortSignal;
  /** Extra headers merged into this single call. */
  readonly headers?: Record<string, string>;
}

/**
 * Source of short-lived bearer tokens (an OAuth refresh flow, a token cache,
 * a rotating app token...).
 *
 * The client calls {@link TokenSource.getToken} at most once per refresh
 * window: concurrent requests that all need a token share a single in-flight
 * refresh instead of stampeding the token endpoint.
 */
export interface TokenSource {
  /** Resolve a usable token. Rejections are propagated to every waiter. */
  getToken(): Promise<string>;
}

/** Account/environment pair used to build the VTEX host of a request. */
export interface TenantParams {
  /** VTEX account name. Defaults to the client's `accountName`. */
  accountName?: string;
  /** VTEX environment. Defaults to the client's `environment`. */
  environment?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://{accountName}.{environment}.com.br/api`. */
  baseUrl?: string;
  /** VTEX account name used by the default base URL and query params. */
  accountName?: string;
  /** VTEX environment used by the default base URL and query params. */
  environment?: string;
  /** App key sent as the `X-VTEX-API-AppKey` header. */
  appKey?: string;
  /** App token sent as the `X-VTEX-API-AppToken` header. */
  appToken?: string;
  /** Short-lived bearer token source, refreshed once for concurrent callers. */
  tokenSource?: TokenSource;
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

/** Params for the price/inventory change notifications. */
export interface NotificationParams extends TenantParams {
  sellerId: string;
  skuId: string;
}

/** Params for `GET /offer-manager/pvt/offers`. */
export interface OffersListParams extends TenantParams {
  sort?: string;
  rows?: number;
  start?: number;
  fq?: string;
}

/** Params for `GET /offer-manager/pvt/product/{productId}`. */
export interface ProductOffersParams extends TenantParams {
  productId: string;
}

/** Params for `GET /offer-manager/pvt/product/{productId}/sku/{skuId}`. */
export interface SkuOffersParams extends TenantParams {
  productId: string;
  skuId: string;
}

/** Params for `GET /seller-register/pvt/seller-leads`. */
export interface SellerLeadsListParams extends TenantParams {
  offset?: number;
  limit?: number;
  isConnected?: string;
  search?: string;
  status?: string;
  orderBy?: string;
}

/** Params for `GET /seller-register/pvt/sellers`. */
export interface SellersListParams extends TenantParams {
  from?: number;
  to?: number;
  keyword?: string;
  integration?: string;
  group?: string;
  isActive?: boolean;
  isBetterScope?: boolean;
  isVtex?: boolean;
  sc?: string;
  sellerType?: number;
  sort?: string;
}

/** Params addressing one seller lead. */
export interface SellerLeadParams extends TenantParams {
  sellerLeadId: string;
}

/** Params for creating a seller out of an accepted lead. */
export interface CreateSellerFromLeadParams extends SellerLeadParams {
  /** Must be `false`: the seller lead is not yet active in Seller Portal. */
  isActive?: boolean;
}

/** Params addressing one seller. */
export interface SellerParams extends TenantParams {
  sellerId: string;
  /** Sales channel (trade policy) filter, forwarded as `sc`. */
  sc?: string;
}

/** Params addressing one seller commission category. */
export interface SellerCommissionParams extends SellerParams {
  categoryId: string;
}

/** Address of the seller's company. */
export interface SellerAddress {
  postalcode: string;
  complement: string;
  street: string;
  number: string;
  neighborhood: string;
  state: string;
  city: string;
}

/** Person responsible for the seller account. */
export interface SellerAccountable {
  name: string;
  email: string;
  phone: string;
}

/** Body sent when inviting or accepting a seller lead. */
export interface SellerLeadInput {
  sellerEmail: string;
  sellerName: string;
  sellerAccountName: string;
  salesChannel: string;
  email: string;
  sellerType: number;
  accountId: string;
  document: string;
  hasAcceptedLegalTerms: boolean;
  address: SellerAddress;
  accountable: SellerAccountable;
  affiliateId?: string;
}

/** Body sent when resending a seller lead invitation. */
export interface ResendSellerLeadInput {
  /** One of `accepted`, `connected` or `invited`. */
  status: string;
}

/** Single commission configuration entry. */
export interface CommissionInput {
  categoryId: string;
  categoryFullPath: string | null;
  productCommissionPercentage: number;
  freightCommissionPercentage: number;
}

/** Mapping between a marketplace sales channel and a seller affiliate. */
export interface MappingInput {
  marketplaceSalesChannel: number;
  sellerChannel: string;
}

/** One patch operation accepted by `PATCH /seller-register/pvt/sellers/{sellerId}`. */
export interface SellerPatch {
  operation: string;
  path: string;
  value: string | number | boolean | null;
}

/** Sales channel configuration available to a seller. */
export interface AvailableSalesChannel {
  id: number;
  isSelected: boolean;
  name: string;
}

/**
 * Body sent when configuring a seller account.
 *
 * `id` and `name` are the only structural requirements enforced by the SDK:
 * every other documented VTEX seller field is forwarded verbatim.
 */
export interface SellerInput {
  /** Seller ID assigned by the marketplace. */
  id: string;
  /** Name of the seller's store. */
  name: string;
  /** Any other VTEX seller configuration field. */
  readonly [field: string]: unknown;
}

/** Price/stock offer for one sales channel. */
export interface OffersPerSalesChannel {
  SaleChannel: number;
  Price: number;
  ListPrice: number;
  PriceWithoutDiscount: number;
  AvailableQuantity: number;
}

/** Offer of a SKU performed by one seller. */
export interface MatchedSkuOffer {
  SellerId: string;
  SellerSkuId: string;
  OffersPerSalesChannel: readonly OffersPerSalesChannel[];
}

/** SKU contained in a matched offer. */
export interface MatchedSku {
  SkuId: string;
  EanId: string | null;
  RefId: string | null;
  Name: string;
  NameComplete: string;
  IsActive: boolean;
  Offers: readonly MatchedSkuOffer[];
}

/** Product offer matched by the marketplace catalog. */
export interface MatchedOffer {
  ProductId: string;
  ProductName: string;
  CategoryId: number;
  BrandId: number;
  LastModified: string;
  Skus: readonly MatchedSku[];
}

/** Mapping between a marketplace sales channel and a seller channel. */
export interface SalesChannelMapping {
  marketplaceSalesChannel: number;
  sellerChannel: string;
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

/**
 * Error thrown when one attempt runs past `timeoutMs`, or when the caller's
 * own signal aborts the request.
 */
export class TimeoutError extends Error {
  /** True when the timeout itself fired, false when the caller aborted. */
  readonly timedOut: boolean;

  constructor(message: string, timedOut: boolean) {
    super(message);
    this.name = "TimeoutError";
    this.timedOut = timedOut;
  }
}

const DEFAULT_ACCOUNT = "apiexamples";
const DEFAULT_ENVIRONMENT = "vtexcommercestable";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;
/** Longest delay `setTimeout` accepts; anything above fires immediately. */
const MAX_TIMER_MS = 2_147_483_647;

interface CallSpec {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Why a controller was aborted, so the error can say it precisely. */
interface AbortReason {
  timedOut: boolean;
}

function abortError(signal: AbortSignal | undefined, reason: AbortReason): Error {
  if (signal?.aborted) {
    return new TimeoutError("Request aborted by caller", false);
  }
  if (reason.timedOut) {
    return new TimeoutError("Request timed out", true);
  }
  return new TimeoutError("Request aborted by caller", false);
}

/**
 * Wait `ms`, but give up as soon as `signal` aborts.
 *
 * A backoff that ignored the caller's signal would keep a cancelled request
 * alive for the whole retry budget.
 */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new TimeoutError("Request aborted by caller", false));
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new TimeoutError("Request aborted by caller", false));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, Math.min(Math.max(ms, 0), MAX_TIMER_MS));
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Typed client for the VTEX Marketplace API.
 *
 * @example
 * const client = new OrchidClient({ accountName: "mystore", appKey, appToken });
 * const sellers = await client.listSellers({ isActive: true });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly accountName: string;
  readonly environment: string;
  private readonly appKey: string | undefined;
  private readonly appToken: string | undefined;
  private readonly tokenSource: TokenSource | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.accountName = options.accountName ?? DEFAULT_ACCOUNT;
    this.environment = options.environment ?? DEFAULT_ENVIRONMENT;
    this.baseUrl = options.baseUrl ?? `https://${this.accountName}.${this.environment}.com.br/api`;
    assertNoCredentials(this.baseUrl);
    this.appKey = options.appKey;
    this.appToken = options.appToken;
    this.tokenSource = options.tokenSource;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    assertSafePath(pathTemplate);
    const filled = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const raw = Object.prototype.hasOwnProperty.call(pathParams, name) ? pathParams[name] : undefined;
      if (raw === undefined || raw === null) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(assertSafePathParam(name, raw));
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = parseBaseUrl(base);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || url.hostname !== baseUrl.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(sanitizeHeaderName(key), sanitizeHeaderValue(String(value)));
    }
    return url;
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into one.
   *
   * Every caller that arrives while a refresh is in flight awaits the same
   * promise, so a burst of N requests triggers exactly one token fetch. The
   * slot is cleared once the promise settles, so the next burst refreshes
   * again instead of reusing a token that may have been rejected.
   */
  async getAccessToken(): Promise<string> {
    const source = this.tokenSource;
    if (!source) {
      throw new Error("No token source configured");
    }
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }
    const pending: Promise<string> = Promise.resolve()
      .then(() => source.getToken())
      .then((token: string) => {
        if (typeof token !== "string" || token.length === 0) {
          throw new Error("Token source returned an empty token");
        }
        return token;
      });
    this.refreshInFlight = pending;
    try {
      return await pending;
    } finally {
      if (this.refreshInFlight === pending) {
        this.refreshInFlight = null;
      }
    }
  }

  /** `POST /notificator/{sellerId}/changenotification/{skuId}/inventory` */
  async notifyInventoryChange(params: NotificationParams, options: CallOptions = {}): Promise<void> {
    await this.request<void>("POST", "/notificator/{sellerId}/changenotification/{skuId}/inventory", {
      pathParams: { sellerId: params.sellerId, skuId: params.skuId },
      query: this.tenant(params),
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `POST /notificator/{sellerId}/changenotification/{skuId}/price` */
  async notifyPriceChange(params: NotificationParams, options: CallOptions = {}): Promise<void> {
    await this.request<void>("POST", "/notificator/{sellerId}/changenotification/{skuId}/price", {
      pathParams: { sellerId: params.sellerId, skuId: params.skuId },
      query: this.tenant(params),
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /offer-manager/pvt/offers` */
  async listMatchedOffers(params: OffersListParams = {}, options: CallOptions = {}): Promise<MatchedOffer[]> {
    return this.request<MatchedOffer[]>("GET", "/offer-manager/pvt/offers", {
      query: { ...this.tenant(params), sort: params.sort, rows: params.rows, start: params.start, fq: params.fq },
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /offer-manager/pvt/product/{productId}` */
  async getProductOffers(params: ProductOffersParams, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/offer-manager/pvt/product/{productId}", {
      pathParams: { productId: params.productId },
      query: this.tenant(params),
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /offer-manager/pvt/product/{productId}/sku/{skuId}` */
  async getSkuOffers(params: SkuOffersParams, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/offer-manager/pvt/product/{productId}/sku/{skuId}", {
      pathParams: { productId: params.productId, skuId: params.skuId },
      query: this.tenant(params),
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /seller-register/pvt/seller-leads` */
  async listSellerLeads(params: SellerLeadsListParams = {}, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/seller-register/pvt/seller-leads", {
      query: {
        ...this.tenant(params),
        offset: params.offset,
        limit: params.limit,
        isConnected: params.isConnected,
        search: params.search,
        status: params.status,
        orderBy: params.orderBy,
      },
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `POST /seller-register/pvt/seller-leads` */
  async createSellerLead(body: SellerLeadInput, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/seller-register/pvt/seller-leads", {
      query: this.tenant({}),
      body,
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `DELETE /seller-register/pvt/seller-leads/{sellerLeadId}` */
  async removeSellerLead(params: SellerLeadParams, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/seller-register/pvt/seller-leads/{sellerLeadId}", {
      pathParams: { sellerLeadId: params.sellerLeadId },
      query: this.tenant(params),
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /seller-register/pvt/seller-leads/{sellerLeadId}` */
  async retrieveSellerLead(params: SellerLeadParams, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/seller-register/pvt/seller-leads/{sellerLeadId}", {
      pathParams: { sellerLeadId: params.sellerLeadId },
      query: this.tenant(params),
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `PUT /seller-register/pvt/seller-leads/{sellerLeadId}` */
  async acceptSellerLead(
    params: SellerLeadParams,
    body: SellerLeadInput,
    options: CallOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/seller-register/pvt/seller-leads/{sellerLeadId}", {
      pathParams: { sellerLeadId: params.sellerLeadId },
      query: this.tenant(params),
      body,
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `PUT /seller-register/pvt/seller-leads/{sellerLeadId}/seller` */
  async createSellerFromSellerLead(
    params: CreateSellerFromLeadParams,
    options: CallOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/seller-register/pvt/seller-leads/{sellerLeadId}/seller", {
      pathParams: { sellerLeadId: params.sellerLeadId },
      query: { ...this.tenant(params), isActive: params.isActive ?? false },
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `PUT /seller-register/pvt/seller-leads/{sellerLeadId}/status` */
  async resendSellerLeadInvite(
    params: SellerLeadParams,
    body: ResendSellerLeadInput,
    options: CallOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/seller-register/pvt/seller-leads/{sellerLeadId}/status", {
      pathParams: { sellerLeadId: params.sellerLeadId },
      query: this.tenant(params),
      body,
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /seller-register/pvt/sellers` */
  async listSellers(params: SellersListParams = {}, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/seller-register/pvt/sellers", {
      query: {
        ...this.tenant(params),
        from: params.from,
        to: params.to,
        keyword: params.keyword,
        integration: params.integration,
        group: params.group,
        isActive: params.isActive,
        isBetterScope: params.isBetterScope,
        isVtex: params.isVtex,
        sc: params.sc,
        sellerType: params.sellerType,
        sort: params.sort,
      },
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `POST /seller-register/pvt/sellers` */
  async upsertSeller(body: SellerInput, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/seller-register/pvt/sellers", {
      query: this.tenant({}),
      body,
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /seller-register/pvt/sellers/{sellerId}` */
  async getSeller(params: SellerParams, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/seller-register/pvt/sellers/{sellerId}", {
      pathParams: { sellerId: params.sellerId },
      query: { ...this.tenant(params), sc: params.sc },
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `PATCH /seller-register/pvt/sellers/{sellerId}` */
  async updateSeller(
    params: SellerParams,
    body: readonly SellerPatch[],
    options: CallOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PATCH", "/seller-register/pvt/sellers/{sellerId}", {
      pathParams: { sellerId: params.sellerId },
      query: this.tenant(params),
      body,
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /seller-register/pvt/sellers/{sellerId}/commissions` */
  async listSellerCommissions(params: SellerParams, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/seller-register/pvt/sellers/{sellerId}/commissions", {
      pathParams: { sellerId: params.sellerId },
      query: this.tenant(params),
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `PUT /seller-register/pvt/sellers/{sellerId}/commissions/categories` */
  async bulkUpsertSellerCommissions(
    params: SellerParams,
    body: readonly CommissionInput[],
    options: CallOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/seller-register/pvt/sellers/{sellerId}/commissions/categories", {
      pathParams: { sellerId: params.sellerId },
      query: this.tenant(params),
      body,
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `DELETE /seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}` */
  async removeSellerCommission(params: SellerCommissionParams, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}", {
      pathParams: { sellerId: params.sellerId, categoryId: params.categoryId },
      query: this.tenant(params),
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}` */
  async getSellerCommission(params: SellerCommissionParams, options: CallOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}", {
      pathParams: { sellerId: params.sellerId, categoryId: params.categoryId },
      query: this.tenant(params),
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `PUT /seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}` */
  async upsertSellerCommission(
    params: SellerCommissionParams,
    body: CommissionInput,
    options: CallOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}", {
      pathParams: { sellerId: params.sellerId, categoryId: params.categoryId },
      query: this.tenant(params),
      body,
      signal: options.signal,
      headers: options.headers,
    });
  }

  /** `GET /seller-register/pvt/sellers/{sellerId}/sales-channel/mapping` */
  async getSalesChannelMapping(params: SellerParams, options: CallOptions = {}): Promise<SalesChannelMapping[]> {
    return this.request<SalesChannelMapping[]>(
      "GET",
      "/seller-register/pvt/sellers/{sellerId}/sales-channel/mapping",
      {
        pathParams: { sellerId: params.sellerId },
        query: { ...this.tenant(params), an: params.accountName ?? this.accountName },
        signal: options.signal,
        headers: options.headers,
      }
    );
  }

  /** `PUT /seller-register/pvt/sellers/{sellerId}/sales-channel/mapping` */
  async upsertSalesChannelMapping(
    params: SellerParams,
    body: readonly MappingInput[],
    options: CallOptions = {}
  ): Promise<SalesChannelMapping[]> {
    return this.request<SalesChannelMapping[]>(
      "PUT",
      "/seller-register/pvt/sellers/{sellerId}/sales-channel/mapping",
      {
        pathParams: { sellerId: params.sellerId },
        query: { ...this.tenant(params), an: params.accountName ?? this.accountName },
        body,
        signal: options.signal,
        headers: options.headers,
      }
    );
  }

  private tenant(params: TenantParams): Record<string, QueryValue> {
    return {
      accountName: params.accountName ?? this.accountName,
      environment: params.environment ?? this.environment,
    };
  }

  /** Redact the configured credentials from anything that may reach a caller. */
  private redact(message: string): string {
    return redactSecrets(message, [this.appToken, this.appKey]);
  }

  /**
   * Validate the tenant segments that end up both in the host and in the
   * query string, so a caller can never point a request at another origin.
   */
  private checkTenant(query: Record<string, QueryValue> | undefined): void {
    if (!query) return;
    const account = query.accountName;
    const environment = query.environment;
    if (typeof account === "string") assertSafeHostSegment("accountName", account);
    if (typeof environment === "string") assertSafeHostSegment("environment", environment);
  }

  /**
   * Send one operation, retrying 429/502/503/504 and network failures.
   *
   * Every attempt gets its own abort controller wired to both the per-attempt
   * timeout and the caller's signal, so a hang is cut at `timeoutMs` and a
   * caller abort stops the request immediately, including during backoff.
   */
  private async request<T>(method: string, pathTemplate: string, spec: CallSpec): Promise<T> {
    this.checkTenant(spec.query);
    const url = this.buildUrl(pathTemplate, spec.pathParams, spec.query);
    const token = this.tokenSource ? await this.getAccessToken() : undefined;

    for (let attempt = 0; ; attempt += 1) {
      if (spec.signal?.aborted) {
        throw new TimeoutError("Request aborted by caller", false);
      }
      const controller = new AbortController();
      const reason: AbortReason = { timedOut: false };
      const timer = setTimeout(() => {
        reason.timedOut = true;
        controller.abort();
      }, Math.min(this.timeoutMs, MAX_TIMER_MS));
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) headers.set("Accept", "application/json");
        if (this.appKey) headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        if (this.appToken) headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        if (token) headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
          init.body = safeStringifyBody(spec.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        if (text.length === 0) {
          parsed = undefined;
        } else {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, text);
            }
            parsed = text;
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        const retryable = RETRYABLE_STATUS.has(response.status);
        if (retryable && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), spec.signal);
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${pathTemplate}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (controller.signal.aborted) {
          throw abortError(spec.signal, reason);
        }
        if (error instanceof TimeoutError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), spec.signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        spec.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /**
   * Backoff before the next attempt: `Retry-After` (seconds or HTTP date)
   * capped at {@link MAX_RETRY_AFTER_MS}, otherwise linear backoff.
   */
  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const fallback = this.baseDelayMs * (attempt + 1);
    if (!header) return fallback;
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
    }
    const date = Date.parse(header);
    if (Number.isFinite(date)) {
      return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_AFTER_MS);
    }
    return fallback;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Harden request params: refuse polluted JSON and drop forbidden keys. */
export function hardenParams(params: Record<string, unknown>): Record<string, unknown> {
  assertSafeJson(params);
  return safeMerge(params);
}

/** True when `value` is a plain record (used by callers validating MCP input). */
export function isParamsObject(value: unknown): value is Record<string, unknown> {
  return isRecord(value);
}
