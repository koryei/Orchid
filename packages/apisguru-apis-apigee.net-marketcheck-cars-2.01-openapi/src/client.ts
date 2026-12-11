/**
 * Zero-dependency TypeScript SDK for the Marketcheck Cars API
 * (`apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */
import { PATHS, SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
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
  /** Retries for 429/502/503/504 and network failures (default 2, capped at 5). */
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
const MAX_RETRIES_CAP = 5;

function fillPath(template: string, params: Record<string, string | number> = {}): string {
  const safeParams = safeRecord(params);
  const filled = template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const raw = safeParams[name];
    if (raw === undefined || raw === null) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathParam(name, String(raw)));
  });
  assertRelativePath(filled.split("/").map((segment) => decodeURIComponent(segment)).join("/"));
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
    return this.get<SearchResponse>(PATHS.dealerInventory, query, options);
  }

  /** `GET /car/recall/{vin}` - recall information for a VIN. */
  getRecallHistory(vin: string, query: QueryParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.byVin<SearchResponse>(PATHS.recall, vin, query, options);
  }

  /** `GET /client/configure/get` - get client filters (CSV). */
  getClientFilters(country: string, options?: RequestOptions): Promise<string> {
    return this.get<string>(PATHS.clientFiltersGet, { country }, options);
  }

  /** `POST /client/configure/set` - set client filters from a CSV file. */
  setClientFilters(
    country: string,
    csvfile: string,
    options?: RequestOptions
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject | undefined>("POST", PATHS.clientFiltersSet, {
      query: { country },
      form: { csvfile },
      signal: options?.signal,
    });
  }

  /** `GET /crm_check/car/{vin}` - CRM check of a particular VIN. */
  crmCheck(vin: string, sale_date: string, options?: RequestOptions): Promise<CRMResponse> {
    return this.byVin<CRMResponse>(PATHS.crmCheck, vin, { sale_date }, options);
  }

  /** `GET /dealer/car/uk/{id}` - UK dealer by id. */
  getUkDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(PATHS.dealerUk, id, query, options);
  }

  /** `GET /dealer/car/{id}` - dealer by id. */
  getDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(PATHS.dealerCar, id, query, options);
  }

  /** `GET /dealer/heavy-equipment/{id}` - heavy equipment dealer by id. */
  getHeavyEquipmentDealer(
    id: string | number,
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<Dealer> {
    return this.byId<Dealer>(PATHS.dealerHeavy, id, query, options);
  }

  /** `GET /dealer/motorcycle/{id}` - motorcycle dealer by id. */
  getMotorcycleDealer(
    id: string | number,
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<Dealer> {
    return this.byId<Dealer>(PATHS.dealerMoto, id, query, options);
  }

  /** `GET /dealer/rv/{id}` - RV dealer by id. */
  getRvDealer(id: string | number, query: QueryParams = {}, options?: RequestOptions): Promise<Dealer> {
    return this.byId<Dealer>(PATHS.dealerRv, id, query, options);
  }

  /** `GET /dealers/car` - find car dealers around a point. */
  dealerSearch(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(PATHS.dealersCar, query, options);
  }

  /** `GET /dealers/car/uk` - find UK car dealers around a point. */
  dealerSearchUk(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(PATHS.dealersUk, query, options);
  }

  /** `GET /dealers/heavy-equipment` - find heavy equipment dealers. */
  dealerSearchHeavyEquipment(
    query: DealerSearchParams = {},
    options?: RequestOptions
  ): Promise<DealersResponse> {
    return this.get<DealersResponse>(PATHS.dealersHeavy, query, options);
  }

  /** `GET /dealers/motorcycle` - find motorcycle dealers. */
  dealerSearchMotorcycle(
    query: DealerSearchParams = {},
    options?: RequestOptions
  ): Promise<DealersResponse> {
    return this.get<DealersResponse>(PATHS.dealersMoto, query, options);
  }

  /** `GET /dealers/rv` - find RV dealers. */
  dealerSearchRv(query: DealerSearchParams = {}, options?: RequestOptions): Promise<DealersResponse> {
    return this.get<DealersResponse>(PATHS.dealersRv, query, options);
  }

  /** `GET /decode/car/epi/{vin}/specs` - EPI VIN decoder. */
  decodeViaEPI(vin: string, options?: RequestOptions): Promise<Build> {
    return this.byVin<Build>(PATHS.decodeEpi, vin, {}, options);
  }

  /** `GET /decode/car/neovin/{vin}/specs` - NeoVIN decoder. */
  decodeViaNeoVIN(vin: string, query: QueryParams = {}, options?: RequestOptions): Promise<NeoVIN> {
    return this.byVin<NeoVIN>(PATHS.decodeNeo, vin, query, options);
  }

  /** `GET /decode/car/{vin}/specs` - VIN decoder. */
  decode(vin: string, options?: RequestOptions): Promise<Build> {
    return this.byVin<Build>(PATHS.decode, vin, {}, options);
  }

  /** `GET /history/car/uk/{vrm}` - UK online listing history. */
  getUkCarHistory(
    vrm: string,
    query: HistoryParams = {},
    options?: RequestOptions
  ): Promise<HistoricalListing[]> {
    return this.call<HistoricalListing[]>("GET", PATHS.historyUk, {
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
    return this.byVin<HistoricalListing[]>(PATHS.historyCar, vin, query, options);
  }

  /** `GET /image/cache/car/{listingID}/{imageID}` - cached car image. */
  getCachedImage(
    listingID: string,
    imageID: string,
    options?: RequestOptions
  ): Promise<CacheImageResponse> {
    return this.call<CacheImageResponse>("GET", PATHS.image, {
      pathParams: { listingID, imageID },
      signal: options?.signal,
    });
  }

  /** `GET /listing/car/auction/{id}` - auction listing by id. */
  getAuctionListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(PATHS.aucListing, id, query, options);
  }

  /** `GET /listing/car/auction/{id}/extra` - auction listing attributes. */
  getAuctionListingExtra(
    id: string | number,
    options?: RequestOptions
  ): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(PATHS.aucExtra, id, {}, options);
  }

  /** `GET /listing/car/auction/{id}/media` - auction listing media. */
  getAuctionListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(PATHS.aucMedia, id, query, options);
  }

  /** `GET /listing/car/fsbo/{id}` - private party listing by id. */
  getFsboListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(PATHS.fsboListing, id, query, options);
  }

  /** `GET /listing/car/fsbo/{id}/extra` - private party listing attributes. */
  getFsboListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(PATHS.fsboExtra, id, {}, options);
  }

  /** `GET /listing/car/fsbo/{id}/media` - private party listing media. */
  getFsboListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(PATHS.fsboMedia, id, query, options);
  }

  /** `GET /listing/car/uk/{id}` - UK dealer listing by id. */
  getUkListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(PATHS.ukListing, id, query, options);
  }

  /** `GET /listing/car/uk/{id}/extra` - UK listing attributes. */
  getUkListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(PATHS.ukExtra, id, {}, options);
  }

  /** `GET /listing/car/uk/{id}/media` - UK listing media. */
  getUkListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(PATHS.ukMedia, id, query, options);
  }

  /** `GET /listing/car/{id}` - dealer listing by id. */
  getListing(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<Listing> {
    return this.byId<Listing>(PATHS.carListing, id, query, options);
  }

  /** `GET /listing/car/{id}/extra` - listing attributes. */
  getListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(PATHS.carExtra, id, {}, options);
  }

  /** `GET /listing/car/{id}/media` - listing media. */
  getListingMedia(id: string | number, query: ListingParams = {}, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(PATHS.carMedia, id, query, options);
  }

  /** `GET /listing/heavy-equipment/{id}` - heavy equipment listing by id. */
  getHeavyEquipmentListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(PATHS.heavyListing, id, {}, options);
  }

  /** `GET /listing/heavy-equipment/{id}/extra` - heavy equipment listing attributes. */
  getHeavyEquipmentListingExtra(
    id: string | number,
    options?: RequestOptions
  ): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(PATHS.heavyExtra, id, {}, options);
  }

  /** `GET /listing/heavy-equipment/{id}/media` - heavy equipment listing media. */
  getHeavyEquipmentListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(PATHS.heavyMedia, id, {}, options);
  }

  /** `GET /listing/motorcycle/{id}` - motorcycle listing by id. */
  getMotorcycleListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(PATHS.motoListing, id, {}, options);
  }

  /** `GET /listing/motorcycle/{id}/extra` - motorcycle listing attributes. */
  getMotorcycleListingExtra(
    id: string | number,
    options?: RequestOptions
  ): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(PATHS.motoExtra, id, {}, options);
  }

  /** `GET /listing/motorcycle/{id}/media` - motorcycle listing media. */
  getMotorcycleListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(PATHS.motoMedia, id, {}, options);
  }

  /** `GET /listing/rv/uk/{id}` - UK RV listing by id. */
  getUkRvListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(PATHS.ukRvListing, id, {}, options);
  }

  /** `GET /listing/rv/uk/{id}/extra` - UK RV listing attributes. */
  getUkRvListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(PATHS.ukRvExtra, id, {}, options);
  }

  /** `GET /listing/rv/uk/{id}/media` - UK RV listing media. */
  getUkRvListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(PATHS.ukRvMedia, id, {}, options);
  }

  /** `GET /listing/rv/{id}` - RV listing by id. */
  getRvListing(id: string | number, options?: RequestOptions): Promise<JsonObject> {
    return this.byId<JsonObject>(PATHS.rvListing, id, {}, options);
  }

  /** `GET /listing/rv/{id}/extra` - RV listing attributes. */
  getRvListingExtra(id: string | number, options?: RequestOptions): Promise<ListingExtraAttributes> {
    return this.byId<ListingExtraAttributes>(PATHS.rvExtra, id, {}, options);
  }

  /** `GET /listing/rv/{id}/media` - RV listing media. */
  getRvListingMedia(id: string | number, options?: RequestOptions): Promise<ListingMedia> {
    return this.byId<ListingMedia>(PATHS.rvMedia, id, {}, options);
  }

  /** `GET /mds/car` - Market Days Supply. */
  getMDS(query: QueryParams = {}, options?: RequestOptions): Promise<Mds> {
    return this.get<Mds>(PATHS.mds, query, options);
  }

  /** `GET /popular/cars` - top 50 popular cars. */
  getPopularCars(car_type: string, query: QueryParams = {}, options?: RequestOptions): Promise<PopularCars> {
    return this.get<PopularCars>(PATHS.popular, { ...query, car_type }, options);
  }

  /** `GET /predict/car/price` - predict car price from specifications. */
  predictCarPrice(car_type: string, query: QueryParams = {}, options?: RequestOptions): Promise<PricePrediction> {
    return this.get<PricePrediction>(PATHS.predictPrice, { ...query, car_type }, options);
  }

  /** `GET /predict/car/uk/fmv` - UK fair market value prediction. */
  fareValue(query: QueryParams = {}, options?: RequestOptions): Promise<FareValue> {
    return this.get<FareValue>(PATHS.ukFmv, query, options);
  }

  /** `GET /predict/car/uk/price` - UK car price prediction. */
  predictUkCarPrice(query: QueryParams = {}, options?: RequestOptions): Promise<PricePrediction> {
    return this.get<PricePrediction>(PATHS.ukPrice, query, options);
  }

  /** `GET /sales/car` - sales count by make/model/year/trim or taxonomy VIN. */
  getSalesCount(query: QueryParams = {}, options?: RequestOptions): Promise<Sales> {
    return this.get<Sales>(PATHS.sales, query, options);
  }

  /** `GET /search/car/active` - active car listings. */
  searchActiveCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(PATHS.searchActive, query, options);
  }

  /** `POST /search/car/active/rank` - rank active car listings. */
  searchAndRankCar(body: JsonObject, query: QueryParams = {}, options?: RequestOptions): Promise<CarRankResponse> {
    return this.post<CarRankResponse>(PATHS.rankSearch, body, query, options);
  }

  /** `POST /search/car/active/rank/listings` - rank a list of listings. */
  rankCar(body: JsonObject, options?: RequestOptions): Promise<CarRankResponse> {
    return this.post<CarRankResponse>(PATHS.rankListings, body, {}, options);
  }

  /** `GET /search/car/auction/active` - active auction car listings. */
  searchAuctionCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(PATHS.auctionActive, query, options);
  }

  /** `GET /search/car/auto-complete` - auto-complete car inputs. */
  autoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(PATHS.autoComplete, query, options);
  }

  /** `GET /search/car/fsbo/active` - active private party listings. */
  searchFsboCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(PATHS.fsboActive, query, options);
  }

  /** `GET /search/car/incentive/oem` - OEM incentive listings. */
  oemSearch(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(PATHS.oem, query, options);
  }

  /** `GET /search/car/recents` - recent car listings (past 90 days). */
  searchRecentCars(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(PATHS.recents, query, options);
  }

  /** `GET /search/car/uk/active` - active UK car listings. */
  searchUkCars(query: UkCarSearchParams = {}, options?: RequestOptions): Promise<UkSearchResponse> {
    return this.get<UkSearchResponse>(PATHS.ukActive, query, options);
  }

  /** `GET /search/car/uk/recents` - recent UK car listings. */
  searchRecentUkCars(query: UkCarSearchParams = {}, options?: RequestOptions): Promise<UkSearchResponse> {
    return this.get<UkSearchResponse>(PATHS.ukRecents, query, options);
  }

  /** `GET /search/heavy-equipment/active` - active heavy equipment listings. */
  searchHeavyEquipment(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(PATHS.heavyActive, query, options);
  }

  /** `GET /search/heavy-equipment/auto-complete` - auto-complete heavy equipment inputs. */
  heavyEquipmentAutoComplete(
    query: AutoCompleteParams,
    options?: RequestOptions
  ): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(PATHS.heavyAutoComplete, query, options);
  }

  /** `GET /search/motorcycle/active` - active motorcycle listings. */
  searchMotorcycles(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(PATHS.motoActive, query, options);
  }

  /** `GET /search/motorcycle/auto-complete` - auto-complete motorcycle inputs. */
  motorcycleAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(PATHS.motoAutoComplete, query, options);
  }

  /** `GET /search/rv/active` - active RV listings. */
  searchRvs(query: CarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(PATHS.rvActive, query, options);
  }

  /** `GET /search/rv/auto-complete` - auto-complete RV inputs. */
  rvAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(PATHS.rvAutoComplete, query, options);
  }

  /** `GET /search/rv/uk/active` - active UK RV listings. */
  searchUkRvs(query: UkCarSearchParams = {}, options?: RequestOptions): Promise<SearchResponse> {
    return this.get<SearchResponse>(PATHS.ukRvActive, query, options);
  }

  /** `GET /specs/car/auto-complete` - taxonomy auto-complete. */
  specsAutoComplete(query: AutoCompleteParams, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(PATHS.specsAutoComplete, query, options);
  }

  /** `GET /specs/car/terms` - taxonomy terms. */
  getTaxonomyTerms(field: string, query: QueryParams = {}, options?: RequestOptions): Promise<AutoCompleteResponse> {
    return this.get<AutoCompleteResponse>(PATHS.specsTerms, { ...query, field }, options);
  }

  /** `GET /stats/car` - national, state and city level market stats. */
  getDailyStats(query: QueryParams = {}, options?: RequestOptions): Promise<DailyStats> {
    return this.get<DailyStats>(PATHS.stats, query, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
