/**
 * Zero-dependency TypeScript SDK for the Marketcheck Cars API
 * (`apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ep = (method: string, path: string, operationId: string): EndpointSpec => ({ method, path, operationId });

const P = {
  dealerInventory: "/car/dealer/inventory/active",
  recall: "/car/recall/{vin}",
  clientFiltersGet: "/client/configure/get",
  clientFiltersSet: "/client/configure/set",
  crmCheck: "/crm_check/car/{vin}",
  dealerUk: "/dealer/car/uk/{id}",
  dealerCar: "/dealer/car/{id}",
  dealerHeavy: "/dealer/heavy-equipment/{id}",
  dealerMoto: "/dealer/motorcycle/{id}",
  dealerRv: "/dealer/rv/{id}",
  dealersCar: "/dealers/car",
  dealersUk: "/dealers/car/uk",
  dealersHeavy: "/dealers/heavy-equipment",
  dealersMoto: "/dealers/motorcycle",
  dealersRv: "/dealers/rv",
  decodeEpi: "/decode/car/epi/{vin}/specs",
  decodeNeo: "/decode/car/neovin/{vin}/specs",
  decode: "/decode/car/{vin}/specs",
  historyUk: "/history/car/uk/{vrm}",
  historyCar: "/history/car/{vin}",
  image: "/image/cache/car/{listingID}/{imageID}",
  aucListing: "/listing/car/auction/{id}",
  aucExtra: "/listing/car/auction/{id}/extra",
  aucMedia: "/listing/car/auction/{id}/media",
  fsboListing: "/listing/car/fsbo/{id}",
  fsboExtra: "/listing/car/fsbo/{id}/extra",
  fsboMedia: "/listing/car/fsbo/{id}/media",
  ukListing: "/listing/car/uk/{id}",
  ukExtra: "/listing/car/uk/{id}/extra",
  ukMedia: "/listing/car/uk/{id}/media",
  carListing: "/listing/car/{id}",
  carExtra: "/listing/car/{id}/extra",
  carMedia: "/listing/car/{id}/media",
  heavyListing: "/listing/heavy-equipment/{id}",
  heavyExtra: "/listing/heavy-equipment/{id}/extra",
  heavyMedia: "/listing/heavy-equipment/{id}/media",
  motoListing: "/listing/motorcycle/{id}",
  motoExtra: "/listing/motorcycle/{id}/extra",
  motoMedia: "/listing/motorcycle/{id}/media",
  ukRvListing: "/listing/rv/uk/{id}",
  ukRvExtra: "/listing/rv/uk/{id}/extra",
  ukRvMedia: "/listing/rv/uk/{id}/media",
  rvListing: "/listing/rv/{id}",
  rvExtra: "/listing/rv/{id}/extra",
  rvMedia: "/listing/rv/{id}/media",
  mds: "/mds/car",
  popular: "/popular/cars",
  predictPrice: "/predict/car/price",
  ukFmv: "/predict/car/uk/fmv",
  ukPrice: "/predict/car/uk/price",
  sales: "/sales/car",
  searchActive: "/search/car/active",
  rankSearch: "/search/car/active/rank",
  rankListings: "/search/car/active/rank/listings",
  auctionActive: "/search/car/auction/active",
  autoComplete: "/search/car/auto-complete",
  fsboActive: "/search/car/fsbo/active",
  oem: "/search/car/incentive/oem",
  recents: "/search/car/recents",
  ukActive: "/search/car/uk/active",
  ukRecents: "/search/car/uk/recents",
  heavyActive: "/search/heavy-equipment/active",
  heavyAutoComplete: "/search/heavy-equipment/auto-complete",
  motoActive: "/search/motorcycle/active",
  motoAutoComplete: "/search/motorcycle/auto-complete",
  rvActive: "/search/rv/active",
  rvAutoComplete: "/search/rv/auto-complete",
  ukRvActive: "/search/rv/uk/active",
  specsAutoComplete: "/specs/car/auto-complete",
  specsTerms: "/specs/car/terms",
  stats: "/stats/car",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", P.dealerInventory, "getDealerInventoryActive"),
  ep("GET", P.recall, "getRecallHistory"),
  ep("GET", P.clientFiltersGet, "getClientFilters"),
  ep("POST", P.clientFiltersSet, "setClientFilters"),
  ep("GET", P.crmCheck, "crmCheck"),
  ep("GET", P.dealerUk, "getUkDealer"),
  ep("GET", P.dealerCar, "getDealer"),
  ep("GET", P.dealerHeavy, "getHeavyEquipmentDealer"),
  ep("GET", P.dealerMoto, "getMotorcycleDealer"),
  ep("GET", P.dealerRv, "getRvDealer"),
  ep("GET", P.dealersCar, "dealerSearch"),
  ep("GET", P.dealersUk, "dealerSearchUk"),
  ep("GET", P.dealersHeavy, "dealerSearchHeavyEquipment"),
  ep("GET", P.dealersMoto, "dealerSearchMotorcycle"),
  ep("GET", P.dealersRv, "dealerSearchRv"),
  ep("GET", P.decodeEpi, "decodeViaEPI"),
  ep("GET", P.decodeNeo, "decodeViaNeoVIN"),
  ep("GET", P.decode, "decode"),
  ep("GET", P.historyUk, "getUkCarHistory"),
  ep("GET", P.historyCar, "getCarHistory"),
  ep("GET", P.image, "getCachedImage"),
  ep("GET", P.aucListing, "getAuctionListing"),
  ep("GET", P.aucExtra, "getAuctionListingExtra"),
  ep("GET", P.aucMedia, "getAuctionListingMedia"),
  ep("GET", P.fsboListing, "getFsboListing"),
  ep("GET", P.fsboExtra, "getFsboListingExtra"),
  ep("GET", P.fsboMedia, "getFsboListingMedia"),
  ep("GET", P.ukListing, "getUkListing"),
  ep("GET", P.ukExtra, "getUkListingExtra"),
  ep("GET", P.ukMedia, "getUkListingMedia"),
  ep("GET", P.carListing, "getListing"),
  ep("GET", P.carExtra, "getListingExtra"),
  ep("GET", P.carMedia, "getListingMedia"),
  ep("GET", P.heavyListing, "getHeavyEquipmentListing"),
  ep("GET", P.heavyExtra, "getHeavyEquipmentListingExtra"),
  ep("GET", P.heavyMedia, "getHeavyEquipmentListingMedia"),
  ep("GET", P.motoListing, "getMotorcycleListing"),
  ep("GET", P.motoExtra, "getMotorcycleListingExtra"),
  ep("GET", P.motoMedia, "getMotorcycleListingMedia"),
  ep("GET", P.ukRvListing, "getUkRvListing"),
  ep("GET", P.ukRvExtra, "getUkRvListingExtra"),
  ep("GET", P.ukRvMedia, "getUkRvListingMedia"),
  ep("GET", P.rvListing, "getRvListing"),
  ep("GET", P.rvExtra, "getRvListingExtra"),
  ep("GET", P.rvMedia, "getRvListingMedia"),
  ep("GET", P.mds, "getMDS"),
  ep("GET", P.popular, "getPopularCars"),
  ep("GET", P.predictPrice, "predictCarPrice"),
  ep("GET", P.ukFmv, "fareValue"),
  ep("GET", P.ukPrice, "predictUkCarPrice"),
  ep("GET", P.sales, "getSalesCount"),
  ep("GET", P.searchActive, "searchActiveCars"),
  ep("POST", P.rankSearch, "searchAndRankCar"),
  ep("POST", P.rankListings, "rankCar"),
  ep("GET", P.auctionActive, "searchAuctionCars"),
  ep("GET", P.autoComplete, "autoComplete"),
  ep("GET", P.fsboActive, "searchFsboCars"),
  ep("GET", P.oem, "oemSearch"),
  ep("GET", P.recents, "searchRecentCars"),
  ep("GET", P.ukActive, "searchUkCars"),
  ep("GET", P.ukRecents, "searchRecentUkCars"),
  ep("GET", P.heavyActive, "searchHeavyEquipment"),
  ep("GET", P.heavyAutoComplete, "heavyEquipmentAutoComplete"),
  ep("GET", P.motoActive, "searchMotorcycles"),
  ep("GET", P.motoAutoComplete, "motorcycleAutoComplete"),
  ep("GET", P.rvActive, "searchRvs"),
  ep("GET", P.rvAutoComplete, "rvAutoComplete"),
  ep("GET", P.ukRvActive, "searchUkRvs"),
  ep("GET", P.specsAutoComplete, "specsAutoComplete"),
  ep("GET", P.specsTerms, "getTaxonomyTerms"),
  ep("GET", P.stats, "getDailyStats"),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose query-string bag shared by every operation. */
export interface QueryParams {
  [param: string]: QueryValue;
}

/** A generic JSON document returned by the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Car search filters accepted by the `/search/*` and `/car/*` operations. */
export interface CarSearchParams extends QueryParams {
  year?: string;
  make?: string;
  model?: string;
  trim?: string;
  vin?: string;
  price_range?: string;
  miles_range?: string;
  msrp_range?: string;
  dom_range?: string;
  rows?: number;
  start?: number;
  sort_by?: string;
  sort_order?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  zip?: string;
  state?: string;
  city?: string;
  dealer_id?: string;
  body_type?: string;
  transmission?: string;
  drivetrain?: string;
  fuel_type?: string;
  exterior_color?: string;
  interior_color?: string;
  facets?: string;
  range_facets?: string;
  stats?: string;
  country?: string;
  car_type?: string;
}

/** UK car search filters. */
export interface UkCarSearchParams extends CarSearchParams {
  postal_code?: string;
  vrm?: string;
  variant?: string;
  county?: string;
}

/** Dealer search filters. */
export interface DealerSearchParams extends QueryParams {
  latitude?: number;
  longitude?: number;
  radius?: number;
  rows?: number;
  start?: number;
  zip?: string;
  state?: string;
  city?: string;
  country?: string;
  dealer_type?: string;
  listing_count_range?: string;
  inventory_url?: string;
  sort_by?: string;
  sort_order?: string;
  facets?: string;
  range_facets?: string;
}

/** Listing detail filters. */
export interface ListingParams extends QueryParams {
  append_api_key?: boolean;
  include_relevant_links?: boolean;
}

/** History filters. */
export interface HistoryParams extends QueryParams {
  fields?: string;
  page?: number;
  include_duplicates?: boolean;
  sort_order?: string;
}

/** Auto-complete filters; `field` and `input` are mandatory. */
export interface AutoCompleteParams extends QueryParams {
  field: string;
  input: string;
  year?: string;
  make?: string;
  model?: string;
  trim?: string;
  body_type?: string;
  vehicle_type?: string;
  transmission?: string;
  drivetrain?: string;
  fuel_type?: string;
  state?: string;
  city?: string;
  inventory_type?: string;
  ignore_case?: boolean;
  term_counts?: boolean;
  sort_by?: string;
  radius?: number;
  zip?: string;
  facet_min_count?: number;
}

/** A car listing returned by the search and listing operations. */
export interface Listing extends JsonObject {
  id?: string;
  vin?: string;
  heading?: string;
  price?: number;
  msrp?: number;
  miles?: number;
  dom?: number;
  dom_active?: number;
  dom_180?: number;
  inventory_type?: string;
  seller_type?: string;
  source?: string;
  vdp_url?: string;
  exterior_color?: string;
  interior_color?: string;
  first_seen_at?: number;
  last_seen_at?: number;
}

/** A dealer record. */
export interface Dealer extends JsonObject {
  id?: string;
  seller_name?: string;
  dealer_type?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  latitude?: string;
  longitude?: string;
  listing_count?: number;
  inventory_url?: string;
  seller_phone?: string;
  seller_email?: string;
  distance?: number;
}

/** Dealers search response. */
export interface DealersResponse extends JsonObject {
  num_found?: number;
  dealers?: Dealer[];
}

/** Car search response. */
export interface SearchResponse extends JsonObject {
  num_found?: number;
  listings?: Listing[];
  facets?: JsonObject;
  range_facets?: JsonObject;
  stats?: JsonObject;
}

/** UK car search response. */
export interface UkSearchResponse extends SearchResponse {
  postal_code?: string;
}

/** Auto-complete response. */
export interface AutoCompleteResponse extends JsonObject {
  terms?: unknown[];
}

/** VIN decode / build specification. */
export interface Build extends JsonObject {
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  body_type?: string;
  vehicle_type?: string;
  engine?: string;
  transmission?: string;
  drivetrain?: string;
  fuel_type?: string;
  cylinders?: number;
  doors?: number;
}

/** NeoVIN decode response. */
export interface NeoVIN extends Build {
  vin?: string;
}

/** Market Days Supply response. */
export interface Mds extends JsonObject {
  mds?: number;
  total_active_cars_for_ymmt?: number;
  total_cars_sold_in_last_45_days?: number;
}

/** Price prediction response. */
export interface PricePrediction extends JsonObject {
  price?: number;
  msrp?: number;
  miles?: number;
}

/** UK fare value response. */
export interface FareValue extends JsonObject {
  fmv_local?: number;
  fmv_national?: number;
  avg_days_to_sold_local?: number;
  avg_days_to_sold_national?: number;
}

/** Popular cars response. */
export interface PopularCars extends JsonObject {
  popular_cars?: JsonObject[];
}

/** Sales count response. */
export interface Sales extends JsonObject {
  sales_count?: number;
}

/** Daily market statistics. */
export interface DailyStats extends JsonObject {
  units_for_sale?: number;
  price_stats?: JsonObject;
  miles_stats?: JsonObject;
  dom?: JsonObject;
}

/** Historical listing entry. */
export interface HistoricalListing extends JsonObject {
  id?: string;
  vin?: string;
  price?: number;
  miles?: number;
  seller_name?: string;
  first_seen_at?: number;
  last_seen_at?: number;
}

/** Listing media payload. */
export interface ListingMedia extends JsonObject {
  id?: string;
  photo_url?: string;
  photo_links?: string[];
}

/** Listing extra attributes payload. */
export interface ListingExtraAttributes extends JsonObject {
  id?: string;
  features?: string[];
  options?: string[];
  seller_cmts?: string;
}

/** Rank response. */
export interface CarRankResponse extends JsonObject {
  num_ranked?: number;
  ranked_listings?: JsonObject[];
}

/** CRM cleanse response. */
export interface CRMResponse extends JsonObject {
  for_sale?: string;
}

/** Cached image response. */
export interface CacheImageResponse extends JsonObject {
  image?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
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

/** Generic operation request understood by {@link OrchidClient.call}. */
export interface OperationRequest extends RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: QueryParams;
  body?: unknown;
  form?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://marketcheck-prod.apigee.net/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const raw = params[name];
    if (raw === undefined || raw === null || String(raw).length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const value = String(raw);
    if (value === "." || value === ".." || /[\\/\r\n]/.test(value)) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Marketcheck Cars API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.MARKETCHECK_API_KEY });
 * const page = await client.searchActiveCars({ make: "ford", rows: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** Execute any operation of the API by method and path template. */
  async call<T = JsonObject>(method: string, pathTemplate: string, req: OperationRequest = {}): Promise<T> {
    const query: QueryParams = { ...(req.query ?? {}) };
    if (this.apiKey !== undefined && query["api_key"] === undefined) {
      query["api_key"] = this.apiKey;
    }
    const url = this.buildUrl(fillPath(pathTemplate, req.pathParams), query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      req.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined;
        if (req.form !== undefined) {
          const form = new FormData();
          for (const [key, value] of Object.entries(req.form)) {
            form.append(key, value);
          }
          body = form;
        } else if (req.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(req.body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        req.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private get<T>(path: string, query: QueryParams, options?: RequestOptions): Promise<T> {
    return this.call<T>("GET", path, { query, signal: options?.signal });
  }

  private byId<T>(path: string, id: string | number, query: QueryParams, options?: RequestOptions): Promise<T> {
    return this.call<T>("GET", path, { pathParams: { id }, query, signal: options?.signal });
  }

  private byVin<T>(path: string, vin: string, query: QueryParams, options?: RequestOptions): Promise<T> {
    return this.call<T>("GET", path, { pathParams: { vin }, query, signal: options?.signal });
  }

  private post<T>(path: string, body: unknown, query: QueryParams, options?: RequestOptions): Promise<T> {
    return this.call<T>("POST", path, { body, query, signal: options?.signal });
  }

  /** `GET /car/dealer/inventory/active` - dealers active inventory. */
  getDealerInventoryActive(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.dealerInventory, query, options);
  }

  /** `GET /car/recall/{vin}` - recall information for a VIN. */
  getRecallHistory(vin: string, query: QueryParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.byVin<SearchResponse>(P.recall, vin, query, options);
  }

  /** `GET /client/configure/get` - get client filters (CSV). */
  getClientFilters(country: string, options?: RequestOptions): Promise<string> {
    return this.get<string>(P.clientFiltersGet, { country }, options);
  }

  /** `POST /client/configure/set` - set client filters from a CSV file. */
  setClientFilters(
    country: string,
    csvfile: string,
    options?: RequestOptions
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject | undefined>("POST", P.clientFiltersSet, {
      query: { country },
      form: { csvfile },
      signal: options?.signal,
    });
  }

  /** `GET /crm_check/car/{vin}` - CRM check of a particular VIN. */
  crmCheck(vin: string, sale_date: string, options?: RequestOptions): Promise<CRMResponse> {
    return this.byVin<CRMResponse>(P.crmCheck, vin, { sale_date }, options);
  }

  /** `GET /dealer/car/uk/{id}` - UK dealer by id. */
  getUkDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(P.dealerUk, id, query, options);
  }

  /** `GET /dealer/car/{id}` - dealer by id. */
  getDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(P.dealerCar, id, query, options);
  }

  /** `GET /dealer/heavy-equipment/{id}` - heavy equipment dealer by id. */
  getHeavyEquipmentDealer(
    id: string | number,
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<Dealer> {
    return this.byId<Dealer>(P.dealerHeavy, id, query, options);
  }

  /** `GET /dealer/motorcycle/{id}` - motorcycle dealer by id. */
  getMotorcycleDealer(
    id: string | number,
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<Dealer> {
    return this.byId<Dealer>(P.dealerMoto, id, query, options);
  }

  /** `GET /dealer/rv/{id}` - RV dealer by id. */
  getRvDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(P.dealerRv, id, query, options);
  }

  /** `GET /dealers/car` - find car dealers around a point. */
  dealerSearch(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealersCar, query, options);
  }

  /** `GET /dealers/car/uk` - find UK car dealers around a point. */
  dealerSearchUk(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealersUk, query, options);
  }

  /** `GET /dealers/heavy-equipment` - find heavy equipment dealers. */
  dealerSearchHeavyEquipment(
    query: DealerSearchParams = {},
    options?: RequestOptions
  ): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealersHeavy, query, options);
  }

  /** `GET /dealers/motorcycle` - find motorcycle dealers. */
  dealerSearchMotorcycle(
    query: DealerSearchParams = {},
    options?: RequestOptions
  ): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealersMoto, query, options);
  }

  /** `GET /dealers/rv` - find RV dealers. */
  dealerSearchRv(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealersRv, query, options);
  }

  /** `GET /decode/car/epi/{vin}/specs` - EPI VIN decoder. */
  decodeViaEPI(vin: string, options?: RequestOptions): Promise<Build> {
    return this.byVin<Build>(P.decodeEpi, vin, {}, options);
  }

  /** `GET /decode/car/neovin/{vin}/specs` - NeoVIN decoder. */
  decodeViaNeoVIN(vin: string, query: QueryParams = {}, options?: RequestOptions): Promise<NeoVIN> {
    return this.byVin<NeoVIN>(P.decodeNeo, vin, query, options);
  }

  /** `GET /decode/car/{vin}/specs` - VIN decoder. */
  decode(vin: string, options?: RequestOptions): Promise<Build> {
    return this.byVin<Build>(P.decode, vin, {}, options);
  }

  /** `GET /history/car/uk/{vrm}` - UK online listing history. */
  getUkCarHistory(
    vrm: string,
    query: HistoryParams = {},
    options?: RequestOptions
  ): Promise<HistoricalListing[]> {
    return this.call<HistoricalListing[]>("GET", P.historyUk, {
      pathParams: { vrm },
      query,
      signal: options?.signal,
    });
  }

  /** `GET /history/car/{vin}` - online listing history for a VIN. */
  getCarHistory(
    vin: string,
    query: HistoryParams = {},
    options?: RequestOptions
  ): Promise<HistoricalListing[]> {
    return this.byVin<HistoricalListing[]>(P.historyCar, vin, query, options);
  }

  /** `GET /image/cache/car/{listingID}/{imageID}` - cached car image. */
  getCachedImage(
    listingID: string,
    imageID: string,
    options?: RequestOptions
  ): Promise<CacheImageResponse> {
    return this.call<CacheImageResponse>("GET", P.image, {
      pathParams: { listingID, imageID },
      signal: options?.signal,
    });
  }

  /** `GET /listing/car/auction/{id}` - auction listing by id. */
  getAuctionListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(P.aucListing, id, query, options);
  }

  /** `GET /listing/car/auction/{id}/extra` - auction listing attributes. */
  getAuctionListingExtra(
    id: string | number,
    options?: RequestOptions
  ): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.aucExtra, id, {}, options);
  }

  /** `GET /listing/car/auction/{id}/media` - auction listing media. */
  getAuctionListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.aucMedia, id, query, options);
  }

  /** `GET /listing/car/fsbo/{id}` - private party listing by id. */
  getFsboListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(P.fsboListing, id, query, options);
  }

  /** `GET /listing/car/fsbo/{id}/extra` - private party listing attributes. */
  getFsboListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.fsboExtra, id, {}, options);
  }

  /** `GET /listing/car/fsbo/{id}/media` - private party listing media. */
  getFsboListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.fsboMedia, id, query, options);
  }

  /** `GET /listing/car/uk/{id}` - UK dealer listing by id. */
  getUkListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(P.ukListing, id, query, options);
  }

  /** `GET /listing/car/uk/{id}/extra` - UK listing attributes. */
  getUkListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.ukExtra, id, {}, options);
  }

  /** `GET /listing/car/uk/{id}/media` - UK listing media. */
  getUkListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.ukMedia, id, query, options);
  }

  /** `GET /listing/car/{id}` - dealer listing by id. */
  getListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(P.carListing, id, query, options);
  }

  /** `GET /listing/car/{id}/extra` - listing attributes. */
  getListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.carExtra, id, {}, options);
  }

  /** `GET /listing/car/{id}/media` - listing media. */
  getListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.carMedia, id, query, options);
  }

  /** `GET /listing/heavy-equipment/{id}` - heavy equipment listing by id. */
  getHeavyEquipmentListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(P.heavyListing, id, {}, options);
  }

  /** `GET /listing/heavy-equipment/{id}/extra` - heavy equipment listing attributes. */
  getHeavyEquipmentListingExtra(
    id: string | number,
    options?: RequestOptions
  ): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.heavyExtra, id, {}, options);
  }

  /** `GET /listing/heavy-equipment/{id}/media` - heavy equipment listing media. */
  getHeavyEquipmentListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.heavyMedia, id, {}, options);
  }

  /** `GET /listing/motorcycle/{id}` - motorcycle listing by id. */
  getMotorcycleListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(P.motoListing, id, {}, options);
  }

  /** `GET /listing/motorcycle/{id}/extra` - motorcycle listing attributes. */
  getMotorcycleListingExtra(
    id: string | number,
    options?: RequestOptions
  ): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.motoExtra, id, {}, options);
  }

  /** `GET /listing/motorcycle/{id}/media` - motorcycle listing media. */
  getMotorcycleListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.motoMedia, id, {}, options);
  }

  /** `GET /listing/rv/uk/{id}` - UK RV listing by id. */
  getUkRvListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(P.ukRvListing, id, {}, options);
  }

  /** `GET /listing/rv/uk/{id}/extra` - UK RV listing attributes. */
  getUkRvListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.ukRvExtra, id, {}, options);
  }

  /** `GET /listing/rv/uk/{id}/media` - UK RV listing media. */
  getUkRvListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.ukRvMedia, id, {}, options);
  }

  /** `GET /listing/rv/{id}` - RV listing by id. */
  getRvListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(P.rvListing, id, {}, options);
  }

  /** `GET /listing/rv/{id}/extra` - RV listing attributes. */
  getRvListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.rvExtra, id, {}, options);
  }

  /** `GET /listing/rv/{id}/media` - RV listing media. */
  getRvListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.rvMedia, id, {}, options);
  }

  /** `GET /mds/car` - Market Days Supply. */
  getMDS(query: QueryParams = {}, options?: RequestOptions): Promise<Mds> {
    return this.get<Mds>(P.mds, query, options);
  }

  /** `GET /popular/cars` - top 50 popular cars. */
  getPopularCars(car_type: string, query: QueryParams = {}, options?: RequestOptions): Promise<PopularCars> {
    return this.get<PopularCars>(P.popular, { car_type, ...query }, options);
  }

  /** `GET /predict/car/price` - predict car price from specifications. */
  predictCarPrice(car_type: string, query: QueryParams = {}, options?: RequestOptions): Promise<PricePrediction> {
    return this.get<PricePrediction>(P.predictPrice, { car_type, ...query }, options);
  }

  /** `GET /predict/car/uk/fmv` - UK fair market value prediction. */
  fareValue(query: QueryParams = {}, options?: RequestOptions): Promise<FareValue> {
    return this.get<FareValue>(P.ukFmv, query, options);
  }

  /** `GET /predict/car/uk/price` - UK car price prediction. */
  predictUkCarPrice(query: QueryParams = {}, options?: RequestOptions): Promise<PricePrediction> {
    return this.get<PricePrediction>(P.ukPrice, query, options);
  }

  /** `GET /sales/car` - sales count by make/model/year/trim or taxonomy VIN. */
  getSalesCount(query: QueryParams = {}, options?: RequestOptions): Promise<Sales> {
    return this.get<Sales>(P.sales, query, options);
  }

  /** `GET /search/car/active` - active car listings. */
  searchActiveCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.searchActive, query, options);
  }

  /** `POST /search/car/active/rank` - rank active car listings. */
  searchAndRankCar(body: JsonObject, query: QueryParams = {}, options?: RequestOptions): Promise<CarRankResponse> {
    return this.post<CarRankResponse>(P.rankSearch, body, query, options);
  }

  /** `POST /search/car/active/rank/listings` - rank a list of listings. */
  rankCar(body: JsonObject, options?: RequestOptions): Promise<CarRankResponse> {
    return this.post<CarRankResponse>(P.rankListings, body, {}, options);
  }

  /** `GET /search/car/auction/active` - active auction car listings. */
  searchAuctionCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.auctionActive, query, options);
  }

  /** `GET /search/car/auto-complete` - auto-complete car inputs. */
  autoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.autoComplete, query, options);
  }

  /** `GET /search/car/fsbo/active` - active private party listings. */
  searchFsboCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.fsboActive, query, options);
  }

  /** `GET /search/car/incentive/oem` - OEM incentive listings. */
  oemSearch(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.oem, query, options);
  }

  /** `GET /search/car/recents` - recent car listings (past 90 days). */
  searchRecentCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.recents, query, options);
  }

  /** `GET /search/car/uk/active` - active UK car listings. */
  searchUkCars(query: UkCarSearchParams = {}, options?: RequestOptions): Promise<UkSearchResponse> {
    return this.get<UkSearchResponse>(P.ukActive, query, options);
  }

  /** `GET /search/car/uk/recents` - recent UK car listings. */
  searchRecentUkCars(query: UkCarSearchParams = {}, options?: RequestOptions): Promise<UkSearchResponse> {
    return this.get<UkSearchResponse>(P.ukRecents, query, options);
  }

  /** `GET /search/heavy-equipment/active` - active heavy equipment listings. */
  searchHeavyEquipment(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.heavyActive, query, options);
  }

  /** `GET /search/heavy-equipment/auto-complete` - auto-complete heavy equipment inputs. */
  heavyEquipmentAutoComplete(
    query: AutoCompleteParams,
    options?: RequestOptions
  ): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.heavyAutoComplete, query, options);
  }

  /** `GET /search/motorcycle/active` - active motorcycle listings. */
  searchMotorcycles(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.motoActive, query, options);
  }

  /** `GET /search/motorcycle/auto-complete` - auto-complete motorcycle inputs. */
  motorcycleAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.motoAutoComplete, query, options);
  }

  /** `GET /search/rv/active` - active RV listings. */
  searchRvs(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.rvActive, query, options);
  }

  /** `GET /search/rv/auto-complete` - auto-complete RV inputs. */
  rvAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.rvAutoComplete, query, options);
  }

  /** `GET /search/rv/uk/active` - active UK RV listings. */
  searchUkRvs(query: UkCarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.ukRvActive, query, options);
  }

  /** `GET /specs/car/auto-complete` - taxonomy auto-complete. */
  specsAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.specsAutoComplete, query, options);
  }

  /** `GET /specs/car/terms` - taxonomy terms. */
  getTaxonomyTerms(field: string, query: QueryParams = {}, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.specsTerms, { field, ...query }, options);
  }

  /** `GET /stats/car` - national, state and city level market stats. */
  getDailyStats(query: QueryParams = {}, options?: RequestOptions): Promise<DailyStats> {
    return this.get<DailyStats>(P.stats, query, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
