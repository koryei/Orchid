/**
 * Zero-dependency TypeScript SDK for the Marketcheck Cars API.
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`. Every operation funnels into one generic request path,
 * `call(method, pathTemplate, request)`, and takes its path from the single
 * table in `./endpoints`.
 */
import { P, SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
import {
  assertRelativePath,
  assertSafePathParam,
  pinnedUrl,
  safeRecord,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  type QueryParams,
  type QueryValue,
} from "./security";

export { SDK_ENDPOINTS };
export type { EndpointSpec, QueryParams, QueryValue };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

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
  inventory_type?: string;
  seller_type?: string;
  vdp_url?: string;
}

/** A dealer record. */
export interface Dealer extends JsonObject {
  id?: string;
  seller_name?: string;
  dealer_type?: string;
  city?: string;
  state?: string;
  zip?: string;
  latitude?: string;
  longitude?: string;
  listing_count?: number;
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
  baseUrl?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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
const RETRYABLE = [429, 502, 503, 504];
const MAX_RETRIES_CAP = 5;

function fillPath(template: string, params: Record<string, string | number> = {}): string {
  const safe = safeRecord(params);
  const filled = template.replace(/\{([^}]+)\}/g, (_m: string, name: string) => {
    const raw = safe[name];
    if (raw === undefined || raw === null) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathParam(name, String(raw)));
  });
  assertRelativePath(filled.split("/").map((s) => decodeURIComponent(s)).join("/"));
  return filled;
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
    this.headers = safeRecord(options.headers ?? {});
    this.timeoutMs = Math.max(1, options.timeoutMs ?? 15_000);
    this.maxRetries = Math.min(MAX_RETRIES_CAP, Math.max(0, options.maxRetries ?? 2));
    this.baseDelayMs = Math.max(0, options.baseDelayMs ?? 50);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    assertRelativePath(path);
    const url = pinnedUrl(this.baseUrl, path);
    for (const [key, value] of Object.entries(safeRecord(query ?? {}))) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of the API by method and path template. */
  async call<T = JsonObject>(method: string, pathTemplate: string, req: OperationRequest = {}): Promise<T> {
    const query: QueryParams = safeRecord({ ...(req.query ?? {}) });
    if (this.apiKey !== undefined && query["api_key"] === undefined) {
      query["api_key"] = this.apiKey;
    }
    const url = this.buildUrl(fillPath(pathTemplate, req.pathParams), query);
    const payload = req.body === undefined ? undefined : sanitizeJson(req.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      req.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined;
        if (req.form !== undefined) {
          const form = new FormData();
          for (const [key, value] of Object.entries(safeRecord(req.form))) {
            form.append(key, value);
          }
          body = form;
        } else if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(payload);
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
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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

  getDealerInventoryActive(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.getDealerInventoryActive, query, options);
  }

  getRecallHistory(vin: string, query: QueryParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.byVin<SearchResponse>(P.getRecallHistory, vin, query, options);
  }

  getClientFilters(country: string, options?: RequestOptions): Promise<string> {
    return this.get<string>(P.getClientFilters, { country }, options);
  }

  setClientFilters(country: string, csvfile: string, options?: RequestOptions): Promise<JsonObject | undefined> {
    return this.call<JsonObject | undefined>("POST", P.setClientFilters, {
      query: { country },
      form: { csvfile },
      signal: options?.signal,
    });
  }

  crmCheck(vin: string, sale_date: string, options?: RequestOptions): Promise<CRMResponse> {
    return this.byVin<CRMResponse>(P.crmCheck, vin, { sale_date }, options);
  }

  getUkDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(P.getUkDealer, id, query, options);
  }

  getDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(P.getDealer, id, query, options);
  }

  getHeavyEquipmentDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(P.getHeavyEquipmentDealer, id, query, options);
  }

  getMotorcycleDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(P.getMotorcycleDealer, id, query, options);
  }

  getRvDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(P.getRvDealer, id, query, options);
  }

  dealerSearch(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealerSearch, query, options);
  }

  dealerSearchUk(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealerSearchUk, query, options);
  }

  dealerSearchHeavyEquipment(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealerSearchHeavyEquipment, query, options);
  }

  dealerSearchMotorcycle(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealerSearchMotorcycle, query, options);
  }

  dealerSearchRv(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(P.dealerSearchRv, query, options);
  }

  decodeViaEPI(vin: string, options?: RequestOptions): Promise<Build> {
    return this.byVin<Build>(P.decodeViaEPI, vin, {}, options);
  }

  decodeViaNeoVIN(vin: string, query: QueryParams = {}, options?: RequestOptions): Promise<NeoVIN> {
    return this.byVin<NeoVIN>(P.decodeViaNeoVIN, vin, query, options);
  }

  decode(vin: string, options?: RequestOptions): Promise<Build> {
    return this.byVin<Build>(P.decode, vin, {}, options);
  }

  getUkCarHistory(vrm: string, query: HistoryParams = {}, options?: RequestOptions): Promise<HistoricalListing[]> {
    return this.call<HistoricalListing[]>("GET", P.getUkCarHistory, {
      pathParams: { vrm },
      query,
      signal: options?.signal,
    });
  }

  getCarHistory(vin: string, query: HistoryParams = {}, options?: RequestOptions): Promise<HistoricalListing[]> {
    return this.byVin<HistoricalListing[]>(P.getCarHistory, vin, query, options);
  }

  getCachedImage(listingID: string, imageID: string, options?: RequestOptions): Promise<CacheImageResponse> {
    return this.call<CacheImageResponse>("GET", P.getCachedImage, {
      pathParams: { listingID, imageID },
      signal: options?.signal,
    });
  }

  getAuctionListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(P.getAuctionListing, id, query, options);
  }

  getAuctionListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.getAuctionListingExtra, id, {}, options);
  }

  getAuctionListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.getAuctionListingMedia, id, query, options);
  }

  getFsboListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(P.getFsboListing, id, query, options);
  }

  getFsboListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.getFsboListingExtra, id, {}, options);
  }

  getFsboListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.getFsboListingMedia, id, query, options);
  }

  getUkListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(P.getUkListing, id, query, options);
  }

  getUkListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.getUkListingExtra, id, {}, options);
  }

  getUkListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.getUkListingMedia, id, query, options);
  }

  getListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(P.getListing, id, query, options);
  }

  getListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.getListingExtra, id, {}, options);
  }

  getListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.getListingMedia, id, query, options);
  }

  getHeavyEquipmentListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(P.getHeavyEquipmentListing, id, {}, options);
  }

  getHeavyEquipmentListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.getHeavyEquipmentListingExtra, id, {}, options);
  }

  getHeavyEquipmentListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.getHeavyEquipmentListingMedia, id, {}, options);
  }

  getMotorcycleListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(P.getMotorcycleListing, id, {}, options);
  }

  getMotorcycleListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.getMotorcycleListingExtra, id, {}, options);
  }

  getMotorcycleListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.getMotorcycleListingMedia, id, {}, options);
  }

  getUkRvListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(P.getUkRvListing, id, {}, options);
  }

  getUkRvListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.getUkRvListingExtra, id, {}, options);
  }

  getUkRvListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.getUkRvListingMedia, id, {}, options);
  }

  getRvListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(P.getRvListing, id, {}, options);
  }

  getRvListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(P.getRvListingExtra, id, {}, options);
  }

  getRvListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(P.getRvListingMedia, id, {}, options);
  }

  getMDS(query: QueryParams = {}, options?: RequestOptions): Promise<Mds> {
    return this.get<Mds>(P.getMDS, query, options);
  }

  getPopularCars(car_type: string, query: QueryParams = {}, options?: RequestOptions): Promise<PopularCars> {
    return this.get<PopularCars>(P.getPopularCars, { ...query, car_type }, options);
  }

  predictCarPrice(car_type: string, query: QueryParams = {}, options?: RequestOptions): Promise<PricePrediction> {
    return this.get<PricePrediction>(P.predictCarPrice, { ...query, car_type }, options);
  }

  fareValue(query: QueryParams = {}, options?: RequestOptions): Promise<FareValue> {
    return this.get<FareValue>(P.fareValue, query, options);
  }

  predictUkCarPrice(query: QueryParams = {}, options?: RequestOptions): Promise<PricePrediction> {
    return this.get<PricePrediction>(P.predictUkCarPrice, query, options);
  }

  getSalesCount(query: QueryParams = {}, options?: RequestOptions): Promise<Sales> {
    return this.get<Sales>(P.getSalesCount, query, options);
  }

  searchActiveCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.searchActiveCars, query, options);
  }

  searchAndRankCar(body: JsonObject, query: QueryParams = {}, options?: RequestOptions): Promise<CarRankResponse> {
    return this.post<CarRankResponse>(P.searchAndRankCar, body, query, options);
  }

  rankCar(body: JsonObject, options?: RequestOptions): Promise<CarRankResponse> {
    return this.post<CarRankResponse>(P.rankCar, body, {}, options);
  }

  searchAuctionCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.searchAuctionCars, query, options);
  }

  autoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.autoComplete, query, options);
  }

  searchFsboCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.searchFsboCars, query, options);
  }

  oemSearch(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.oemSearch, query, options);
  }

  searchRecentCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.searchRecentCars, query, options);
  }

  searchUkCars(query: UkCarSearchParams = {}, options?: RequestOptions): Promise<UkSearchResponse> {
    return this.get<UkSearchResponse>(P.searchUkCars, query, options);
  }

  searchRecentUkCars(query: UkCarSearchParams = {}, options?: RequestOptions): Promise<UkSearchResponse> {
    return this.get<UkSearchResponse>(P.searchRecentUkCars, query, options);
  }

  searchHeavyEquipment(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.searchHeavyEquipment, query, options);
  }

  heavyEquipmentAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.heavyEquipmentAutoComplete, query, options);
  }

  searchMotorcycles(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.searchMotorcycles, query, options);
  }

  motorcycleAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.motorcycleAutoComplete, query, options);
  }

  searchRvs(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.searchRvs, query, options);
  }

  rvAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.rvAutoComplete, query, options);
  }

  searchUkRvs(query: UkCarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(P.searchUkRvs, query, options);
  }

  specsAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.specsAutoComplete, query, options);
  }

  getTaxonomyTerms(field: string, query: QueryParams = {}, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(P.getTaxonomyTerms, { ...query, field }, options);
  }

  getDailyStats(query: QueryParams = {}, options?: RequestOptions): Promise<DailyStats> {
    return this.get<DailyStats>(P.getDailyStats, query, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
