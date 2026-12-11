/**
 * Public TypeScript surface of the Marketcheck Cars SDK: fetch shape, JSON
 * documents, per-operation parameter bags and the typed response payloads.
 * Kept separate from `./client` so the runtime code stays small.
 */
import type { QueryParams } from "./security";

export type { QueryParams, QueryValue } from "./security";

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

/** Constructor options for the SDK client. */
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

/** Generic operation request understood by the client `call` method. */
export interface OperationRequest extends RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: QueryParams;
  body?: unknown;
  form?: Record<string, string>;
}
