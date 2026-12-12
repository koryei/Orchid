import { z } from "zod";
import { safeSegment, safeText } from "./strict-object";

/** A bounded string that must not carry CRLF or NUL characters. */
export const safeTextField = safeText;

/** Optional bounded string. */
export const strOpt = safeText.optional();
/** Optional finite number. */
export const numOpt = z.number().finite().optional();
/** Optional integer. */
export const intOpt = z.number().int().optional();
/** Optional boolean. */
export const boolOpt = z.boolean().optional();
/** Optional sort direction. */
export const sortOrder = z.enum(["asc", "desc", "ASC", "DESC"]).optional();

/** Path id: a safe segment or a positive integer. */
export const pid = z.union([safeSegment, z.number().int().positive()]);

/** A 10 to 17 character alphanumeric VIN. */
export const vin = z
  .string()
  .min(10)
  .max(17)
  .regex(/^[A-Za-z0-9]+$/);

/** A country code accepted by the client filter operations. */
export const country = z.enum(["US", "CA", "UK"]);

/** Shared paging parameters. */
export const paging = {
  rows: z.number().int().min(0).max(1000).optional(),
  start: z.number().int().min(0).optional(),
  sort_by: strOpt,
  sort_order: sortOrder,
};

/** Shared car search filters. */
export const carFilters = {
  year: strOpt,
  make: strOpt,
  model: strOpt,
  trim: strOpt,
  vin: strOpt,
  price_range: strOpt,
  miles_range: strOpt,
  msrp_range: strOpt,
  dom_range: strOpt,
  latitude: numOpt,
  longitude: numOpt,
  radius: z.number().int().min(0).max(7000).optional(),
  zip: strOpt,
  state: strOpt,
  city: strOpt,
  dealer_id: strOpt,
  body_type: strOpt,
  transmission: strOpt,
  drivetrain: strOpt,
  fuel_type: strOpt,
  exterior_color: strOpt,
  interior_color: strOpt,
  facets: strOpt,
  range_facets: strOpt,
  stats: strOpt,
  country: strOpt,
  car_type: z.enum(["new", "used", "certified"]).optional(),
  ...paging,
};

/** UK car search filters. */
export const ukCarFilters = {
  ...carFilters,
  postal_code: strOpt,
  vrm: strOpt,
  variant: strOpt,
  county: strOpt,
};

/** Dealer search filters. */
export const dealerFilters = {
  latitude: numOpt,
  longitude: numOpt,
  radius: intOpt,
  zip: strOpt,
  state: strOpt,
  city: strOpt,
  country: strOpt,
  dealer_type: z.enum(["franchise", "independent"]).optional(),
  listing_count_range: strOpt,
  inventory_url: strOpt,
  facets: strOpt,
  range_facets: strOpt,
  ...paging,
};

/** Listing detail filters. */
export const listingFilters = {
  append_api_key: boolOpt,
  include_relevant_links: boolOpt,
};

/** Media filters. */
export const mediaFilters = { append_api_key: boolOpt };

/** History filters. */
export const historyFilters = {
  page: z.number().int().min(0).optional(),
  include_duplicates: boolOpt,
  sort_order: sortOrder,
};

/** Auto-complete fields. */
export const autoCompleteFields = {
  field: safeText,
  input: safeText,
  year: strOpt,
  make: strOpt,
  model: strOpt,
  trim: strOpt,
  body_type: strOpt,
  vehicle_type: strOpt,
  transmission: strOpt,
  drivetrain: strOpt,
  fuel_type: strOpt,
  state: strOpt,
  city: strOpt,
  inventory_type: z.enum(["new", "used"]).optional(),
  ignore_case: boolOpt,
  term_counts: boolOpt,
  sort_by: z.enum(["index", "count"]).optional(),
  radius: intOpt,
  zip: strOpt,
  facet_min_count: numOpt,
};

/** VIN decoder taxonomy fields. */
export const specFields = {
  year: strOpt,
  make: strOpt,
  model: strOpt,
  trim: strOpt,
  body_type: strOpt,
  body_subtype: strOpt,
  vehicle_type: strOpt,
  transmission: strOpt,
  drivetrain: strOpt,
  fuel_type: strOpt,
  engine: strOpt,
  engine_size: strOpt,
  engine_block: strOpt,
};

/** Ranking request body. */
export const rankBody = {
  listing_ids: z.array(safeSegment).min(1).max(100),
  ranking_criteria: z
    .object({
      price: z.number().min(0).max(1).optional(),
      miles: z.number().min(0).max(1).optional(),
      dom: z.number().min(0).max(1).optional(),
      dom_active: z.number().min(0).max(1).optional(),
      dom_180: z.number().min(0).max(1).optional(),
      is_certified: z.number().min(0).max(1).optional(),
      carfax_1_owner: z.number().min(0).max(1).optional(),
      carfax_clean_title: z.number().min(0).max(1).optional(),
    })
    .strict()
    .optional(),
};

/** Shared enum and bounded fields reused by several operations. */
export const opt = {
  carType: z.enum(["new", "used"]),
  usedNew: z.enum(["new", "used"]).optional(),
  usCa: z.enum(["us", "ca", "US", "CA"]).optional(),
  lowerUsCa: z.enum(["us", "ca"]).optional(),
  transmission: z.enum(["Manual", "Automatic"]).optional(),
  drivetrain: z.enum(["4WD", "AWD", "FWD", "RWD"]).optional(),
  engineBlock: z.enum(["I", "V", "H"]).optional(),
  hundredRadius: z.number().int().min(0).max(100).optional(),
  carFilters,
};
